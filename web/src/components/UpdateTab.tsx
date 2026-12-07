import { useEffect, useState, useCallback } from "react";
import { api } from "../lib/api";
import { Skeleton } from "./Skeleton";

interface UpdateStatus {
  current: string;
  latest: string | null;
  latest_url: string | null;
  latest_name: string | null;
  latest_body: string | null;
  published_at: string | null;
  updating: boolean;
  update_stage: string | null;
  update_error: string | null;
  last_check: string | null;
  check_error: string | null;
}

const STAGE_LABELS: Record<string, string> = {
  gitpull: "Обновление кода",
  build: "Сборка образов",
  up: "Перезапуск сервисов",
  done: "Завершено",
  error: "Ошибка",
};

function UpdateSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Загрузка статуса обновлений">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="card space-y-3">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-6 w-44" />
          {i === 1 && <Skeleton className="h-3 w-36" />}
        </div>
      ))}
    </div>
  );
}

export function UpdateTab() {
  const [status, setStatus] = useState<UpdateStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const data = await api.get<UpdateStatus>("/update/status");
      setStatus(data);
      setError(null);
    } catch {
      setError("Не удалось загрузить статус обновлений");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 10_000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  // Auto-clear action error
  useEffect(() => {
    if (!actionError) return;
    const t = setTimeout(() => setActionError(null), 8000);
    return () => clearTimeout(t);
  }, [actionError]);

  const handleTrigger = async () => {
    setActionError(null);
    try {
      await api.post("/update/update", {});
      await fetchStatus();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Ошибка сети";
      setActionError(msg);
    }
  };

  if (loading) {
    return <UpdateSkeleton />;
  }

  if (error || !status) {
    return (
      <div className="card p-6 text-center">
        <p role="alert" className="text-sm text-error">{error || "Нет данных"}</p>
        <button type="button" onClick={fetchStatus} className="btn-secondary mt-3">
          Повторить
        </button>
      </div>
    );
  }

  const upToDate = status.latest !== null && status.current === status.latest;
  const hasUpdate = status.latest !== null && status.current !== status.latest && !status.updating;

  const statusBadge = (() => {
    if (status.updating) return { cls: "badge-warning", text: "Обновление…" };
    if (status.update_error) return { cls: "badge-error", text: `Ошибка: ${status.update_error}` };
    if (upToDate) return { cls: "badge-success", text: "Система обновлена" };
    if (hasUpdate) return { cls: "badge-warning", text: `Доступна версия ${status.latest}` };
    if (status.check_error) return { cls: "badge-error", text: `Ошибка проверки: ${status.check_error}` };
    return { cls: "badge-neutral", text: "Нет данных" };
  })();

  // Clean body for display
  const bodySnippet = status.latest_body
    ? status.latest_body
        .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/^#+\s*/gm, "")
        .replace(/[*`~_]/g, "")
        .substring(0, 600)
    : "";

  return (
    <div className="space-y-4" aria-live="polite">
      {/* Status */}
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
            Состояние обновлений
          </h2>
          <span className={statusBadge.cls}>{statusBadge.text}</span>
        </div>
      </div>

      {/* Version info */}
      <div className="card">
        <h2 className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
          Версии
        </h2>
        <div className="space-y-2 text-sm">
          {[
            { label: "Текущая", value: status.current },
            { label: "Доступна", value: status.latest || "—" },
            { label: "Опубликована", value: status.published_at || "—" },
            { label: "Проверка", value: status.last_check || "—" },
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between gap-4 border-b border-line py-2 last:border-b-0">
              <span className="text-ink-2">{label}</span>
              <span className="font-mono font-semibold text-ink">{value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Release notes */}
      {bodySnippet && (
        <div className="card">
          <h2 className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
            Описание релиза
          </h2>
          <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-ink-2">
            {bodySnippet}
          </pre>
        </div>
      )}

      {/* Actions */}
      <div className="card">
        <h2 className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
          Действия
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={status.updating || !hasUpdate}
            onClick={handleTrigger}
            className="btn-primary"
          >
            {status.updating ? (
              <span className="inline-flex items-center gap-2">
                <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Обновление…
              </span>
            ) : hasUpdate ? (
              `Обновить до ${status.latest}`
            ) : (
              "Обновлений нет"
            )}
          </button>
          {status.latest_url && (
            <a
              href={status.latest_url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary"
            >
              GitHub
            </a>
          )}
        </div>

        {/* Update progress */}
        {status.updating && (
          <div className="mt-4 space-y-1">
            {["gitpull", "build", "up"].map((stage) => {
              const idx = ["gitpull", "build", "up"].indexOf(stage);
              const currentIdx = ["gitpull", "build", "up", "done", "error"].indexOf(status.update_stage || "");
              const done = currentIdx > idx;
              const active = status.update_stage === stage;
              return (
                <div
                  key={stage}
                  className={`flex items-center gap-2 py-1 text-sm ${
                    active ? "font-semibold text-ink" :
                    done ? "text-muted" :
                    "text-muted opacity-60"
                  }`}
                >
                  <span className={`inline-flex h-4 w-4 items-center justify-center rounded-[2px] border text-[10px] ${
                    done ? "border-success bg-success text-on-accent" :
                    active ? "border-accent bg-accent text-on-accent" :
                    "border-line"
                  }`}>
                    {done ? "✓" : active ? "●" : ""}
                  </span>
                  {STAGE_LABELS[stage] || stage}
                </div>
              );
            })}
          </div>
        )}

        {/* Error display */}
        {status.update_error && (
          <div role="alert" className="mt-4 rounded-[4px] border border-error px-4 py-3 text-sm font-medium text-error">
            {status.update_error}
          </div>
        )}

        {actionError && (
          <div role="alert" className="mt-3 rounded-[4px] border border-error px-4 py-2 text-xs font-medium text-error">
            {actionError}
          </div>
        )}
      </div>
    </div>
  );
}
