"""Update watcher: polls GitHub releases and exposes a read-only status UI."""
import argparse
import json
import os
import re
import socket
import subprocess
import threading
import time
from html import escape
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import Request, urlopen

# ---- configuration ----------------------------------------------------------
# The single public repo — same for all deployments.
REPO = "young-dead-body/tg-gtw"
CURRENT_VERSION = os.getenv("UPDATE_CURRENT_VERSION", "0.1.0")
POLL_INTERVAL = int(os.getenv("UPDATE_POLL_INTERVAL", "300"))  # 5 minutes
COMPOSE_FILE = os.getenv("COMPOSE_FILE", "docker-compose.yml")
COMPOSE_PROJECT = os.getenv("COMPOSE_PROJECT_DIR", "/app")
# Absolute path of the compose project on the *host*. Needed to bind-mount the
# project into a throwaway `docker:cli` container that performs the final
# stack recreate, so the recreate survives the updater container being replaced.
HOST_PROJECT_DIR = os.getenv("HOST_PROJECT_DIR", "/opt/telegram-gateway")
# Compose project name; must match the running stack so we never spawn a
# separate "app" stack.
COMPOSE_PROJECT_NAME = os.getenv("COMPOSE_PROJECT_NAME") or "telegram-gateway"
HEALTH_URL = os.getenv("UPDATE_HEALTH_URL", "http://api:8080/health")

# ---- state ------------------------------------------------------------------
state_lock = threading.Lock()
state: dict = {
    "current": CURRENT_VERSION,
    "latest": None,
    "latest_url": None,
    "latest_name": None,
    "latest_body": None,
    "published_at": None,
    # update workflow
    "updating": False,
    "update_stage": None,
    "update_error": None,
    "last_check": None,
    "check_error": None,
}


# ---- GitHub release polling -------------------------------------------------
def _github_api_url() -> str | None:
    """Parse REPO=owner/name and return the releases API URL."""
    repo = REPO.strip()
    if not repo or "/" not in repo:
        return None
    return f"https://api.github.com/repos/{repo}/releases?per_page=3"


def fetch_latest() -> tuple[str, str, str, str, str] | None:
    """Return (tag_name, html_url, published_at, name, body) of the latest release, or None."""
    api_url = _github_api_url()
    if not api_url:
        return None
    req = Request(api_url)
    req.add_header("Accept", "application/vnd.github+json")
    req.add_header("User-Agent", "tg-gtw-update/1.0")
    # GitHub token for higher rate limits (optional)
    token = os.getenv("GITHUB_TOKEN") or os.getenv("GITHUB_API_TOKEN") or os.getenv("GH_TOKEN")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    try:
        with urlopen(req, timeout=15) as resp:
            releases = json.loads(resp.read().decode())
    except Exception as exc:
        with state_lock:
            state["check_error"] = str(exc)
        return None
    if not isinstance(releases, list) or not releases:
        return None
    latest = releases[0]
    return (
        latest.get("tag_name", "").lstrip("v"),
        latest.get("html_url", ""),
        latest.get("published_at", ""),
        latest.get("name", ""),
        latest.get("body", ""),
    )


def poll_loop() -> None:
    while True:
        result = fetch_latest()
        with state_lock:
            state["last_check"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
            if result:
                state["latest"], state["latest_url"], state["published_at"], state["latest_name"], state["latest_body"] = result
                state["check_error"] = None
        time.sleep(POLL_INTERVAL)


# ---- docker compose helpers -------------------------------------------------
def compose(*args: str) -> subprocess.CompletedProcess:
    # COMPOSE_PROJECT_DIR is the project directory (cwd / compose-file base),
    # NOT a valid project name. Use the real project name explicitly so the
    # updater targets the running stack instead of spawning an "app" stack.
    return subprocess.run(
        ["docker", "compose", "-f", COMPOSE_FILE, "-p", COMPOSE_PROJECT_NAME, *args],
        capture_output=True, text=True, timeout=600, cwd=COMPOSE_PROJECT,
    )


def trigger_update() -> None:
    """Pull latest source, rebuild images and recreate changed services."""
    with state_lock:
        if state["updating"]:
            return
        state["updating"] = True
        state["update_stage"] = "gitpull"
        state["update_error"] = None

    try:
        # 1. Pull latest source from git. Stash any local modifications
        #    (hotfixes applied directly on the server) so the fast-forward
        #    can proceed; try to re-apply them afterwards.
        subprocess.run(
            ["git", "stash", "push", "-m", "update-auto-stash"],
            capture_output=True, timeout=30, cwd=COMPOSE_PROJECT,
        )
        git = subprocess.run(
            ["git", "pull", "--ff-only"],
            capture_output=True, text=True, timeout=120, cwd=COMPOSE_PROJECT,
        )
        if git.returncode != 0:
            # Try to restore stash on failure
            subprocess.run(
                ["git", "stash", "pop"],
                capture_output=True, timeout=30, cwd=COMPOSE_PROJECT,
            )
            raise RuntimeError(f"git pull failed: {git.stderr or git.stdout}")
        # Re-apply local modifications (may produce conflicts; non-fatal)
        stash_pop = subprocess.run(
            ["git", "stash", "pop"],
            capture_output=True, timeout=30, cwd=COMPOSE_PROJECT,
        )
        if stash_pop.returncode != 0:
            # If pop fails (conflicts), drop the stash and continue with upstream
            subprocess.run(
                ["git", "stash", "drop"],
                capture_output=True, timeout=10, cwd=COMPOSE_PROJECT,
            )
        with state_lock:
            state["update_stage"] = "build"
        # 2. Rebuild images (--pull ensures base images are fresh)
        build = compose("build", "--pull")
        if build.returncode != 0:
            raise RuntimeError(f"build failed: {build.stderr or build.stdout}")
        with state_lock:
            state["update_stage"] = "up"
        # 3. Recreate the whole stack from a throwaway container built from
        #    this same updater image (it ships docker + compose). Running
        #    `docker compose up` directly from this process would kill us
        #    mid-flight when compose recreates the `update` container itself
        #    (it must stop the old one before starting the new one). That left
        #    api/web/nginx in the `Created` state and the site returned 502.
        #
        #    CRITICAL: bind-mount source paths in compose are resolved by the
        #    HOST docker daemon, not inside this helper container. So the
        #    project MUST be mounted at the same absolute path it has on the
        #    host (HOST_PROJECT_DIR), and compose must be pointed at that path.
        #    Mounting it at a different path (e.g. /app) makes compose emit
        #    /app/... sources that do not exist on the host, and file mounts
        #    like ./infra/nginx/nginx.conf fail with "not a directory".
        helper_image = subprocess.run(
            ["docker", "inspect", socket.gethostname(),
             "--format", "{{.Config.Image}}"],
            capture_output=True, text=True, timeout=30,
        ).stdout.strip() or "telegram-gateway-update:latest"
        host_compose = os.path.join(HOST_PROJECT_DIR, os.path.basename(COMPOSE_FILE))
        recreate = subprocess.run(
            [
                "docker", "run", "-d", "--rm",
                "--entrypoint", "docker",
                "-v", "/var/run/docker.sock:/var/run/docker.sock",
                "-v", f"{HOST_PROJECT_DIR}:{HOST_PROJECT_DIR}",
                "-w", HOST_PROJECT_DIR,
                helper_image, "compose", "-f", host_compose,
                "-p", COMPOSE_PROJECT_NAME,
                "up", "-d", "--force-recreate", "--remove-orphans",
                "api", "web", "nginx", "telegram-proxy", "update",
            ],
            capture_output=True, text=True, timeout=600,
        )
        if recreate.returncode != 0:
            raise RuntimeError(f"up failed: {recreate.stderr or recreate.stdout}")
        # 4. Update current version (best-effort from latest)
        with state_lock:
            if state["latest"]:
                state["current"] = state["latest"]
                # Persist the new version into .env so it survives restarts
                _write_env_version(state["latest"])
            state["update_stage"] = "done"
    except Exception as exc:
        with state_lock:
            state["update_error"] = str(exc)
            state["update_stage"] = "error"
    finally:
        with state_lock:
            state["updating"] = False


def _write_env_version(version: str) -> None:
    """Update UPDATE_CURRENT_VERSION in .env so the new version is visible after restart."""
    env_path = Path(COMPOSE_PROJECT) / ".env"
    if not env_path.is_file():
        return
    text = env_path.read_text()
    updated = False
    lines = text.splitlines()
    for i, line in enumerate(lines):
        if line.startswith("UPDATE_CURRENT_VERSION="):
            lines[i] = f"UPDATE_CURRENT_VERSION={version}"
            updated = True
            break
    if not updated:
        lines.append(f"UPDATE_CURRENT_VERSION={version}")
    env_path.write_text("\n".join(lines) + "\n")


# ---- health checkpoint (before/after update) ---------------------------------
def health_ok() -> bool:
    try:
        req = Request(HEALTH_URL)
        with urlopen(req, timeout=5) as resp:
            return resp.status == 200
    except Exception:
        return False


# ---- HTTP handler -----------------------------------------------------------
class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/":
            self._page()
        elif self.path == "/status":
            self._json_status()
        else:
            self.send_error(404)

    def do_POST(self):
        if self.path == "/update":
            self._trigger()
        else:
            self.send_error(404)

    def _json_status(self):
        with state_lock:
            data = dict(state)
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _trigger(self):
        with state_lock:
            busy = state["updating"]
        if busy:
            self.send_error(409, "Update already in progress")
            return
        # Run update in background
        threading.Thread(target=trigger_update, daemon=True).start()
        self.send_response(202)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.end_headers()
        self.wfile.write(b"Update started\n")

    def _page(self):
        with state_lock:
            current = state["current"]
            latest = state["latest"]
            latest_url = state["latest_url"]
            latest_name = state["latest_name"]
            latest_body = state["latest_body"]
            published_at = state["published_at"]
            updating = state["updating"]
            update_stage = state["update_stage"]
            update_error = state["update_error"]
            last_check = state["last_check"]
            check_error = state["check_error"]

        up_to_date = (latest is not None) and (current == latest)
        has_update = (latest is not None) and (current != latest) and not updating

        # Status badge logic
        if updating:
            status_cls = "updating"
            status_text = "Обновление…"
        elif update_error:
            status_cls = "error"
            status_text = f"Ошибка обновления: {escape(update_error)}"
        elif up_to_date:
            status_cls = "ok"
            status_text = "Система обновлена"
        elif has_update:
            status_cls = "update"
            status_text = f"Доступна версия {escape(latest or '')}"
        elif check_error:
            status_cls = "warn"
            status_text = f"Ошибка проверки: {escape(check_error)}"
        else:
            status_cls = "warn"
            status_text = "Нет данных о релизах"

        # Release body (strip markdown headers / links for plain-text snippet)
        body_snippet = ""
        if latest_body:
            cleaned = re.sub(r"\[([^]]*)]\([^)]*\)", r"\1", latest_body)
            cleaned = re.sub(r"^#+\s*", "", cleaned, flags=re.MULTILINE)
            cleaned = re.sub(r"[*`~_]", "", cleaned)
            body_snippet = escape(cleaned[:600])

        stage_labels = {"gitpull": "Обновление кода…", "build": "Сборка образов…", "up": "Перезапуск сервисов…", "done": "Завершено", "error": "Ошибка"}
        initial_stage = escape(stage_labels.get(update_stage or "", "")) if updating else ""
        initial_error = escape(update_error or "")

        latest_name_esc = escape(latest_name or latest or "")
        latest_ver_esc = escape(latest or "")

        html = f"""<!doctype html>
<html lang="ru">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>TG Gateway — Обновления</title>
<style>
:root{{--brand-50:#f5f3ff;--brand-100:#ede9fe;--brand-200:#ddd6fe;--brand-300:#c4b5fd;--brand-400:#a78bfa;--brand-500:#8b5cf6;--brand-600:#7c3aed;--brand-700:#6d28d9;--brand-800:#5b21b6;--brand-900:#4c1d95}}
*{{box-sizing:border-box;margin:0;padding:0}}
body{{font:16px/1.6 'Inter','SF Pro Display',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:linear-gradient(135deg,#f5f3ff 0%,#ede9fe 30%,#e0e7ff 70%,#f5f3ff 100%);color:#1e1b4b;min-height:100vh;display:flex;flex-direction:column}}
.header{{background:rgba(255,255,255,.7);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);padding:1rem 1.5rem;border-bottom:1px solid rgba(139,92,246,.15);display:flex;align-items:center;gap:.75rem}}
.header h1{{font-size:1.125rem;font-weight:700}}
.header .back{{display:inline-flex;align-items:center;gap:.25rem;color:var(--brand-600);font-size:.8125rem;font-weight:600;text-decoration:none;padding:.375rem .625rem;border-radius:.5rem;transition:all .2s}}
.header .back:hover{{background:var(--brand-50);color:var(--brand-700)}}
.header .back svg{{width:1rem;height:1rem}}
.container{{max-width:48rem;margin:1.5rem auto;padding:0 1rem;flex:1}}
.card{{background:rgba(255,255,255,.7);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);border:1px solid rgba(255,255,255,.3);border-radius:1rem;padding:1.5rem;margin-bottom:1rem;box-shadow:0 1px 3px rgba(0,0,0,.04),0 1px 2px rgba(0,0,0,.06)}}
.card h2{{font-size:.9375rem;font-weight:700;margin-bottom:.75rem}}
.card h3{{font-size:.875rem;font-weight:600;margin-bottom:.5rem}}
.row{{display:flex;justify-content:space-between;padding:.5rem .75rem;border-left:3px solid transparent;font-size:.875rem;border-radius:.375rem;margin-bottom:1px;transition:background .15s}}
.row:nth-child(even){{background:rgba(139,92,246,.04)}}
.row:nth-child(odd){{background:rgba(255,255,255,.4)}}
.row:hover{{background:rgba(139,92,246,.08);border-left-color:var(--brand-300)}}
.label{{color:#6b7280}}
.value{{font-weight:600}}
.value.available{{color:var(--brand-600)}}
.value.current{{color:#065f46}}
.badge{{display:inline-flex;align-items:center;gap:.375rem;padding:.25rem .75rem;border-radius:999px;font-size:.75rem;font-weight:600}}
.badge.ok{{background:#d1fae5;color:#065f46}}
.badge.update{{background:#dbeafe;color:#1e3a5f}}
.badge.updating{{background:#fef3c7;color:#92400e}}
.badge.error{{background:#fecaca;color:#991b1b}}
.badge.warn{{background:#fef3c7;color:#78350f}}
.badge .dot{{width:6px;height:6px;border-radius:50%}}
.badge.ok .dot{{background:#10b981}}
.badge.update .dot{{background:#3b82f6}}
.badge.updating .dot{{background:#f59e0b;animation:pulse 1.5s infinite}}
.badge.error .dot{{background:#ef4444}}
.badge.warn .dot{{background:#f59e0b}}
@keyframes pulse{{50%{{opacity:.4}}}}
.btn{{display:inline-flex;align-items:center;gap:.5rem;padding:.625rem 1.25rem;border-radius:.75rem;font-size:.875rem;font-weight:600;border:none;cursor:pointer;text-decoration:none;transition:all .2s}}
.btn-update{{background:linear-gradient(135deg,var(--brand-500),var(--brand-600));color:#fff;box-shadow:0 4px 14px rgba(139,92,246,.25)}}
.btn-update:hover{{filter:brightness(1.1);box-shadow:0 6px 20px rgba(139,92,246,.35);transform:translateY(-1px)}}
.btn-update:active{{transform:scale(.98)}}
.btn-update:disabled{{background:#e5e7eb;color:#9ca3af;box-shadow:none;cursor:not-allowed;transform:none;filter:none}}
.btn-back{{display:inline-flex;align-items:center;gap:.375rem;background:rgba(255,255,255,.8);color:var(--brand-600);border:1px solid rgba(139,92,246,.2);margin-top:.75rem}}
.btn-back:hover{{background:#fff;border-color:var(--brand-400)}}
.footer{{padding:1rem 1.5rem;border-top:1px solid rgba(139,92,246,.1);font-size:.75rem;color:#9ca3af;text-align:center;background:rgba(255,255,255,.5)}}
.release-notes{{font-size:.8125rem;color:#4b5563;line-height:1.5;max-height:240px;overflow-y:auto;white-space:pre-wrap;word-break:break-word}}
.release-notes::-webkit-scrollbar{{width:4px}}
.release-notes::-webkit-scrollbar-thumb{{background:var(--brand-300);border-radius:2px}}
/* Modal */
.modal-overlay{{position:fixed;inset:0;background:rgba(30,27,75,.5);display:flex;align-items:center;justify-content:center;z-index:100;backdrop-filter:blur(8px);animation:fadeIn .2s ease}}
.modal{{background:rgba(255,255,255,.95);backdrop-filter:blur(20px);border:1px solid rgba(255,255,255,.5);border-radius:1.25rem;padding:2rem;max-width:26rem;width:90%;box-shadow:0 25px 50px rgba(139,92,246,.15);animation:scaleIn .25s ease}}
.modal h3{{font-size:1.125rem;font-weight:700;margin-bottom:.25rem}}
.modal .ver{{font-size:.8125rem;color:var(--brand-600);font-weight:600;margin-bottom:.75rem}}
.modal .desc{{font-size:.8125rem;color:#6b7280;margin-bottom:1rem;line-height:1.5;max-height:150px;overflow-y:auto}}
.modal .desc::-webkit-scrollbar{{width:4px}}
.modal .desc::-webkit-scrollbar-thumb{{background:var(--brand-300);border-radius:2px}}
.spinner{{display:inline-block;width:2.25rem;height:2.25rem;border:3px solid var(--brand-200);border-top-color:var(--brand-500);border-radius:50%;animation:spin .7s linear infinite;margin-bottom:.75rem}}
@keyframes spin{{to{{transform:rotate(360deg)}}}}
@keyframes fadeIn{{from{{opacity:0}}to{{opacity:1}}}}
@keyframes scaleIn{{from{{opacity:0;transform:scale(.95)}}to{{opacity:1;transform:scale(1)}}}}
.stage-list{{text-align:left;margin-bottom:1rem}}
.stage-item{{display:flex;align-items:center;gap:.5rem;padding:.375rem 0;font-size:.8125rem;color:#9ca3af}}
.stage-item .check{{width:1rem;height:1rem;border-radius:50%;border:2px solid #e5e7eb;flex-shrink:0;transition:all .2s}}
.stage-item.active{{color:#1e1b4b;font-weight:600}}
.stage-item.active .check{{border-color:var(--brand-500);background:var(--brand-500)}}
.stage-item.done{{color:#6b7280}}
.stage-item.done .check{{border-color:#10b981;background:#10b981;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='20 6 9 17 4 12'%3E%3C/polyline%3E%3C/svg%3E");background-size:10px;background-position:center;background-repeat:no-repeat}}
.stage-item.error{{color:#dc2626;font-weight:600}}
.stage-item.error .check{{border-color:#ef4444;background:#fecaca}}
.stage-done{{color:#10b981;font-weight:600;font-size:1rem}}
.stage-done-icon{{display:inline-flex;align-items:center;justify-content:center;width:3rem;height:3rem;border-radius:50%;background:#d1fae5;color:#065f46;margin-bottom:.5rem}}
.stage-error-icon{{display:inline-flex;align-items:center;justify-content:center;width:3rem;height:3rem;border-radius:50%;background:#fecaca;color:#991b1b;margin-bottom:.5rem}}
@media(max-width:640px){{.header{{padding:.75rem 1rem}}.container{{margin:1rem auto}}.modal{{padding:1.5rem}}}}
</style>
<div class="header">
  <a href="/?account=1" class="back">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><polyline points="12 19 5 12 12 5"/></svg>
    Личный кабинет
  </a>
  <h1>Обновления</h1>
</div>
<div class="container" id="content">
  <div class="card">
    <h2>Состояние</h2>
    <span class="badge {status_cls}" id="status-badge"><span class="dot"></span>{status_text}</span>
  </div>
  <div class="card">
    <h2>Версии</h2>
    <div class="row"><span class="label">Текущая</span><span class="value current" id="row-current">{escape(current)}</span></div>
    <div class="row"><span class="label">Доступна</span><span class="value available" id="row-latest">{escape(latest or '—')}</span></div>
    <div class="row"><span class="label">Опубликована</span><span class="value" id="row-published">{escape(published_at or '—')}</span></div>
    <div class="row"><span class="label">Проверка</span><span class="value" id="row-check">{escape(last_check or '—')}</span></div>
  </div>
  {"""<div class="card"><h2>Описание релиза</h2><div class="release-notes" id="release-notes">""" + body_snippet + """</div></div>""" if body_snippet else ""}
  <div class="card">
    <h2>Действия</h2>
    <div style="display:flex;align-items:center;gap:.75rem;flex-wrap:wrap">
      <button type="button" class="btn btn-update" id="btn-update" {"disabled" if not has_update and not updating else ""}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
        {"Обновить до " + escape(latest) if has_update else "Обновление…" if updating else "Обновлений нет"}
      </button>
      {"""<a href=""" + escape(latest_url or "#") + """ target="_blank" class="btn btn-back">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
        GitHub
      </a>""" if latest_url else ""}
    </div>
  </div>
</div>
<div class="footer">Обновление каждые {POLL_INTERVAL // 60} мин · Только чтение</div>
<div id="modal-container"></div>
<script>
var stageLabels = {{"gitpull":"Обновление кода","build":"Сборка образов","up":"Перезапуск сервисов","done":"Завершено","error":"Ошибка"}};
var STAGES = ["gitpull","build","up"];
var isUpdating = {'true' if updating else 'false'};
var initialStage = "{initial_stage}";
var initialError = "{initial_error}";
var latestVer = "{latest_ver_esc}";
var latestName = "{latest_name_esc}";
var latestBody = {json.dumps(body_snippet) if body_snippet else '""'};

function el(id) {{ return document.getElementById(id); }}

function formatTime(iso) {{
  if (!iso) return "—";
  var d = new Date(iso + (iso.endsWith("Z") ? "" : "Z"));
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString();
}}

function buildStages(currentStage) {{
  var html = '<div class="stage-list">';
  var found = false;
  for (var i = 0; i < STAGES.length; i++) {{
    var s = STAGES[i];
    var cls = '';
    if (!found && s === currentStage) {{ found = true; cls = ' active'; }}
    else if (!found) {{ cls = ' done'; }}
    html += '<div class="stage-item' + cls + '"><span class="check"></span>' + stageLabels[s] + '</div>';
  }}
  if (currentStage === 'done') {{
    html += '<div class="stage-item done"><span class="check"></span>' + stageLabels.done + '</div>';
  }} else if (currentStage === 'error') {{
    html += '<div class="stage-item error"><span class="check"></span>' + stageLabels.error + '</div>';
  }}
  html += '</div>';
  return html;
}}

function showModal(stage, error) {{
  var container = el("modal-container");
  var isDone = stage === "done";
  var isErr = stage === "error";
  var icon = '';
  var title = '';
  if (isDone) {{
    icon = '<div class="stage-done-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div>';
    title = '<p class="stage-done">Обновление завершено</p>';
  }} else if (isErr) {{
    icon = '<div class="stage-error-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg></div>';
    title = '<p style="color:#dc2626;font-weight:600;font-size:.9375rem">Ошибка обновления</p>';
  }} else {{
    icon = '<div class="spinner"></div>';
    title = '<p style="font-weight:600;font-size:.9375rem;color:#1e1b4b">Идёт обновление</p>';
  }}
  var verHtml = latestVer ? '<div class="ver">' + latestName + '</div>' : '';
  var stagesHtml = (isDone || isErr) ? '' : buildStages(stage);
  var descHtml = (isDone || isErr) ? '' : (latestBody ? '<div class="desc">' + latestBody + '</div>' : '');
  var errHtml = error ? '<p style="color:#dc2626;font-size:.8125rem;margin-top:.5rem">' + error + '</p>' : '';
  var btnHtml = '';
  if (isDone) {{
    btnHtml = '<button class="btn btn-update" id="modal-close" style="margin-top:.75rem">OK</button>';
  }} else if (isErr) {{
    btnHtml = '<button class="btn btn-back" id="modal-close">Закрыть</button>';
  }}
  container.innerHTML = '<div class="modal-overlay" onclick="if(event.target===this)document.getElementById(\\'modal-container\\').innerHTML=\\'\\'"><div class="modal">' +
    icon + title + verHtml + stagesHtml + descHtml + errHtml + btnHtml + '</div></div>';
  var closeBtn = el("modal-close");
  if (closeBtn) closeBtn.onclick = function() {{
    container.innerHTML = "";
    if (isDone) location.reload();
  }};
}}

function pollStatus() {{
  fetch("/update/status").then(function(r) {{ return r.json(); }}).then(function(s) {{
    el("btn-update").disabled = !s.latest || s.current === s.latest || s.updating;
    if (s.latest_name) latestName = s.latest_name;
    if (s.latest_body) {{ var b = s.latest_body; latestBody = b.replace(/\\[([^\\]]*)]\\([^\\)]*\\)/g,'$1').replace(/^#+\\s*/gm,'').replace(/[*`~_]/g,'').substring(0,600); }}
    if (s.latest) latestVer = s.latest;
    if (s.updating) {{
      showModal(s.update_stage || "gitpull", s.update_error);
      el("btn-update").textContent = "Обновление…";
    }} else if (s.update_error) {{
      showModal(s.update_stage || "error", s.update_error);
    }} else if (s.update_stage === "done") {{
      showModal("done", null);
      el("row-current").textContent = s.current;
      el("status-badge").innerHTML = '<span class="dot"></span>Система обновлена';
      el("status-badge").className = "badge ok";
      el("btn-update").textContent = "Обновлений нет";
    }}
    el("row-latest").textContent = s.latest || "—";
    el("row-published").textContent = formatTime(s.published_at);
    el("row-check").textContent = formatTime(s.last_check);
    if (!s.updating && s.update_stage !== "done" && !s.update_error) {{
      el("modal-container").innerHTML = "";
    }}
  }});
}}

document.addEventListener('DOMContentLoaded', function() {{
  // format initial server times to local
  var pub = el("row-published");
  if (pub) pub.textContent = formatTime(pub.textContent);
  var chk = el("row-check");
  if (chk) chk.textContent = formatTime(chk.textContent);

el("btn-update").onclick = function() {{
  showModal("gitpull", null);
  el("btn-update").disabled = true;
  el("btn-update").innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> Обновление…';
  el("status-badge").innerHTML = '<span class="dot"></span>Обновление…';
  el("status-badge").className = "badge updating";
  fetch("/update/update", {{method:"POST"}}).then(function(r) {{
    if (r.status === 409) {{ showModal("error", "Обновление уже выполняется"); return; }}
    if (!r.ok) {{ showModal("error", "Ошибка сервера: " + r.status); return; }}
    var interval = setInterval(function() {{
      fetch("/update/status").then(function(r) {{ return r.json(); }}).then(function(s) {{
        if (!s.updating) {{ clearInterval(interval); }}
        pollStatus();
      }});
    }}, 2000);
    setTimeout(function() {{ clearInterval(interval); }}, 600000);
  }}).catch(function(e) {{
    showModal("error", "Ошибка сети: " + e.message);
  }});
}};
}});

if (isUpdating && initialStage) {{
  showModal(initialStage, initialError);
  var resumeInterval = setInterval(function() {{
    fetch("/update/status").then(function(r) {{ return r.json(); }}).then(function(s) {{
      if (!s.updating) {{ clearInterval(resumeInterval); }}
      pollStatus();
    }});
  }}, 2000);
  setTimeout(function() {{ clearInterval(resumeInterval); }}, 600000);
}}
</script>
"""
        body = html.encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format, *args):
        pass  # suppress access log to stderr


# ---- main -------------------------------------------------------------------
if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Update watcher server")
    parser.add_argument("--host", default="0.0.0.0")
    parser.add_argument("--port", type=int, default=8089)
    args = parser.parse_args()

    # Initial fetch
    result = fetch_latest()
    with state_lock:
        state["last_check"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        if result:
            state["latest"], state["latest_url"], state["published_at"], state["latest_name"], state["latest_body"] = result

    # Background polling
    t = threading.Thread(target=poll_loop, daemon=True)
    t.start()

    print(f"Update watcher listening on {args.host}:{args.port}")
    with ThreadingHTTPServer((args.host, args.port), Handler) as server:
        server.serve_forever()
