"""Update watcher: polls GitHub releases and exposes a read-only status UI."""
import argparse
import json
import os
import subprocess
import threading
import time
from html import escape
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import Request, urlopen

# ---- configuration ----------------------------------------------------------
REPO = os.getenv("UPDATE_REPO", "")
CURRENT_VERSION = os.getenv("UPDATE_CURRENT_VERSION", "0.1.0")
POLL_INTERVAL = int(os.getenv("UPDATE_POLL_INTERVAL", "300"))  # 5 minutes
COMPOSE_FILE = os.getenv("COMPOSE_FILE", "docker-compose.yml")
COMPOSE_PROJECT = os.getenv("COMPOSE_PROJECT_DIR", "/app")
HEALTH_URL = os.getenv("UPDATE_HEALTH_URL", "http://api:8080/health")

# ---- state ------------------------------------------------------------------
state_lock = threading.Lock()
state: dict = {
    "current": CURRENT_VERSION,
    "latest": None,
    "latest_url": None,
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


def fetch_latest() -> tuple[str, str, str] | None:
    """Return (tag_name, html_url, published_at) of the latest release, or None."""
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
    )


def poll_loop() -> None:
    while True:
        result = fetch_latest()
        with state_lock:
            state["last_check"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
            if result:
                state["latest"], state["latest_url"], state["published_at"] = result
                state["check_error"] = None
        time.sleep(POLL_INTERVAL)


# ---- docker compose helpers -------------------------------------------------
def compose(*args: str) -> subprocess.CompletedProcess:
    # COMPOSE_PROJECT_DIR is the project directory (cwd / compose-file base),
    # NOT a valid project name. Use the real project name explicitly so the
    # updater targets the running stack instead of spawning an "app" stack.
    project = os.getenv("COMPOSE_PROJECT_NAME") or "telegram-gateway"
    return subprocess.run(
        ["docker", "compose", "-f", COMPOSE_FILE, "-p", project, *args],
        capture_output=True, text=True, timeout=600, cwd=COMPOSE_PROJECT,
    )


def trigger_update() -> None:
    """Pull new images and recreate changed services."""
    with state_lock:
        if state["updating"]:
            return
        state["updating"] = True
        state["update_stage"] = "pull"
        state["update_error"] = None

    try:
        # 1. Pull new images
        pull = compose("pull")
        if pull.returncode != 0:
            raise RuntimeError(f"pull failed: {pull.stderr or pull.stdout}")
        with state_lock:
            state["update_stage"] = "up"
        # 2. Recreate changed services
        up = compose("up", "-d", "--remove-orphans")
        if up.returncode != 0:
            raise RuntimeError(f"up failed: {up.stderr or up.stdout}")
        # 3. Update current version (best-effort from latest)
        with state_lock:
            if state["latest"]:
                state["current"] = state["latest"]
            state["update_stage"] = "done"
    except Exception as exc:
        with state_lock:
            state["update_error"] = str(exc)
            state["update_stage"] = "error"
    finally:
        with state_lock:
            state["updating"] = False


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
            status_text = "Обновление..."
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

        stage_labels = {"pull": "Загрузка образов…", "up": "Перезапуск сервисов…", "done": "Завершено", "error": "Ошибка"}
        initial_stage = escape(stage_labels.get(update_stage or "", "")) if updating else ""
        initial_error = escape(update_error or "")

        html = f"""<!doctype html>
<html lang="ru">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>TG Gateway — Обновления</title>
<style>
*{{box-sizing:border-box;margin:0;padding:0}}
body{{font:16px system-ui;background:#111827;color:#f3f4f6;min-height:100vh;display:flex;flex-direction:column}}
.header{{background:#1f2937;padding:1rem 1.5rem;border-bottom:1px solid #374151}}
.header h1{{font-size:1.25rem}}
.header p{{font-size:.75rem;color:#9ca3af;margin-top:.25rem}}
.container{{max-width:48rem;margin:2rem auto;padding:0 1rem;flex:1}}
.card{{background:#1f2937;border-radius:.75rem;padding:1.5rem;margin-bottom:1rem}}
.card h2{{font-size:1rem;margin-bottom:.75rem}}
.row{{display:flex;justify-content:space-between;padding:.5rem 0;border-bottom:1px solid #374151;font-size:.875rem}}
.row:last-child{{border-bottom:none}}
.label{{color:#9ca3af}}
.value{{font-weight:600}}
.badge{{display:inline-block;padding:.25rem .75rem;border-radius:999px;font-size:.75rem;font-weight:600}}
.badge.ok{{background:#065f46;color:#d1fae5}}
.badge.update{{background:#1e3a5f;color:#dbeafe}}
.badge.updating{{background:#92400e;color:#fef3c7}}
.badge.error{{background:#991b1b;color:#fecaca}}
.badge.warn{{background:#78350f;color:#fef3c7}}
.btn{{display:inline-block;padding:.5rem 1rem;border-radius:.5rem;font-size:.875rem;font-weight:600;border:none;cursor:pointer;text-decoration:none}}
.btn-update{{background:#2563eb;color:#fff}}
.btn-update:hover{{background:#1d4ed8}}
.btn-update:disabled{{background:#374151;color:#9ca3af;cursor:not-allowed}}
.btn-close{{background:#374151;color:#d1d5db;margin-top:.75rem}}
.btn-close:hover{{background:#4b5563}}
.footer{{padding:1rem 1.5rem;border-top:1px solid #374151;font-size:.75rem;color:#6b7280;text-align:center}}
/* Modal */
.modal-overlay{{position:fixed;inset:0;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;z-index:100;backdrop-filter:blur(4px)}}
.modal{{background:#1f2937;border-radius:1rem;padding:2rem;max-width:24rem;width:90%;text-align:center;box-shadow:0 25px 50px rgba(0,0,0,.5)}}
.modal h3{{font-size:1.125rem;margin-bottom:.75rem}}
.modal p{{font-size:.875rem;color:#9ca3af;margin-bottom:1rem}}
.spinner{{display:inline-block;width:2.5rem;height:2.5rem;border:3px solid #374151;border-top-color:#3b82f6;border-radius:50%;animation:spin .8s linear infinite;margin-bottom:1rem}}
@keyframes spin{{to{{transform:rotate(360deg)}}}}
.stage-done{{color:#34d399}}
.stage-error{{color:#f87171}}
@media(max-width:640px){{.header{{padding:.75rem 1rem}}.container{{margin:1rem auto}}}}
</style>
<div class="header">
  <h1>TG Gateway — Обновления</h1>
  <p>Управление версиями сервиса</p>
</div>
<div class="container" id="content">
  <div class="card">
    <h2>Состояние</h2>
    <span class="badge {status_cls}" id="status-badge">{status_text}</span>
  </div>
  <div class="card">
    <h2>Версии</h2>
    <div class="row"><span class="label">Текущая</span><span class="value" id="row-current">{escape(current)}</span></div>
    <div class="row"><span class="label">Последняя</span><span class="value" id="row-latest">{escape(latest or '—')}</span></div>
    <div class="row"><span class="label">Опубликована</span><span class="value" id="row-published">{escape(published_at or '—')}</span></div>
    <div class="row"><span class="label">Проверка</span><span class="value" id="row-check">{escape(last_check or '—')}</span></div>
  </div>
  <div class="card">
    <h2>Действия</h2>
    <button type="button" class="btn btn-update" id="btn-update" {"disabled" if not has_update and not updating else ""}>
      {"Обновить до " + escape(latest) if has_update else "Обновление..." if updating else "Обновлений нет"}
    </button>
    {f'<p style="margin-top:.75rem;font-size:.875rem;color:#9ca3af">Релиз: <a href="{escape(latest_url or "#")}" target="_blank" style="color:#93c5fd">{escape(latest_url or "—")}</a></p>' if latest_url else ""}
  </div>
</div>
<div class="footer">Обновление каждые {POLL_INTERVAL // 60} мин · Только чтение</div>
<div id="modal-container"></div>
<script>
var stageLabels = {{"pull":"Загрузка образов…","up":"Перезапуск сервисов…","done":"Завершено","error":"Ошибка"}};
var updating = {str(updating).lower()};
var initialStage = "{initial_stage}";
var initialError = "{initial_error}";

function el(id) {{ return document.getElementById(id); }}

function showModal(stage, error) {{
  var container = el("modal-container");
  var label = stageLabels[stage] || stage || "Подготовка…";
  var isDone = stage === "done";
  var isErr = stage === "error";
  var spinner = isDone || isErr ? "" : '<div class="spinner"></div>';
  var statusCls = isDone ? " stage-done" : (isErr ? " stage-error" : "");
  var msg = error ? ('<p style="color:#fca5a5;font-size:.8125rem;margin-top:.5rem">' + error + '</p>') : "";
  var btnLabel = isDone ? "OK" : (isErr ? "Закрыть" : "");
  var btn = (isDone || isErr) ? '<button class="btn btn-close" id="modal-close">' + btnLabel + '</button>' : "";
  container.innerHTML = '<div class="modal-overlay"><div class="modal">' + spinner +
    '<p class="' + statusCls + '">' + label + '</p>' + msg + btn + '</div></div>';
  var closeBtn = el("modal-close");
  if (closeBtn) closeBtn.onclick = function() {{
    container.innerHTML = "";
    if (isDone) location.reload();
  }};
}}

function pollStatus() {{
  fetch("/status").then(function(r) {{ return r.json(); }}).then(function(s) {{
    el("btn-update").disabled = !s.latest || s.current === s.latest || s.updating;
    if (s.updating) {{
      showModal(s.update_stage || "pull", s.update_error);
      el("btn-update").textContent = "Обновление…";
    }} else if (s.update_error) {{
      showModal(s.update_stage || "error", s.update_error);
    }} else if (s.update_stage === "done") {{
      showModal("done", null);
      el("row-current").textContent = s.current;
      el("status-badge").textContent = "Система обновлена";
      el("status-badge").className = "badge ok";
      el("btn-update").textContent = "Обновлений нет";
    }}
    // Refresh static fields
    el("row-latest").textContent = s.latest || "—";
    el("row-published").textContent = s.published_at || "—";
    el("row-check").textContent = s.last_check || "—";
    if (!s.updating && s.update_stage !== "done" && !s.update_error) {{
      el("modal-container").innerHTML = "";
    }}
  }});
}}

el("btn-update").onclick = function() {{
  fetch("/update", {{method:"POST"}}).then(function(r) {{
    if (r.status === 409) {{ alert("Обновление уже выполняется"); return; }}
    if (!r.ok) {{ alert("Ошибка: " + r.status); return; }}
    showModal("pull", null);
    el("btn-update").disabled = true;
    el("btn-update").textContent = "Обновление…";
    el("status-badge").textContent = "Обновление…";
    el("status-badge").className = "badge updating";
    var interval = setInterval(function() {{
      fetch("/status").then(function(r) {{ return r.json(); }}).then(function(s) {{
        if (!s.updating) {{ clearInterval(interval); }}
        pollStatus();
      }});
    }}, 2000);
    // Safety cleanup after 10 minutes
    setTimeout(function() {{ clearInterval(interval); }}, 600000);
  }}).catch(function(e) {{
    alert("Ошибка сети: " + e.message);
  }});
}};

// If page loaded mid-update, show modal
if (updating && initialStage) {{
  showModal(initialStage, initialError);
  var resumeInterval = setInterval(function() {{
    fetch("/status").then(function(r) {{ return r.json(); }}).then(function(s) {{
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
            state["latest"], state["latest_url"], state["published_at"] = result

    # Background polling
    t = threading.Thread(target=poll_loop, daemon=True)
    t.start()

    print(f"Update watcher listening on {args.host}:{args.port}")
    with ThreadingHTTPServer((args.host, args.port), Handler) as server:
        server.serve_forever()
