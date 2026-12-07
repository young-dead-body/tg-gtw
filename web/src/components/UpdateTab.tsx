import { useEffect, useState, useCallback } from "react";
import { api } from "../lib/api";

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

export function UpdateTab() {
  const [status, setStatus] = useState<UpdateStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [optimisticUpdating, setOptimisticUpdating] = useState(false);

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
    setOptimisticUpdating(true);
    try {
      await api.post("/update/update", {});
      await fetchStatus();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Ошибка сети";
      setActionError(msg);
      setOptimisticUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="card p-5">
            <div className="skeleton h-3 w-28 mb-3" />
            <div className="skeleton h-6 w-44" />
          </div>
        ))}
      </div>
    );
  }

  if (error || !status) {
    return (
      <div className="card p-6 text-center">
        <p className="text-sm text-red-500">{error || "Нет данных"}</p>
        <button type="button" onClick={fetchStatus} className="btn-secondary mt-3 text-xs">
          Повторить
        </button>
      </div>
    );
  }

  const updating = status.updating || optimisticUpdating;

  const upToDate = status.latest !== null && status.current === status.latest;
  const hasUpdate = status.latest !== null && status.current !== status.latest && !updating;

  const statusBadge = (() => {
    if (status.updating || optimisticUpdating) return { cls: "badge-warning", text: "Обновление…" };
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
    <div className="space-y-5">
      {/* Status */}
      <div className="card p-5">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Состояние обновлений
          </h2>
          <span className={statusBadge.cls}>{statusBadge.text}</span>
        </div>
      </div>

      {/* Version info */}
      <div className="card p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3">
          Версии
        </h2>
        <div className="space-y-2 text-sm">
          {[
            { label: "Текущая", value: status.current, cls: "text-emerald-700 dark:text-emerald-300" },
            { label: "Доступна", value: status.latest || "—", cls: "text-brand-700 dark:text-brand-300" },
            { label: "Опубликована", value: status.published_at ? new Date(status.published_at + (status.published_at.endsWith("Z") ? "" : "Z")).toLocaleString() : "—", cls: "" },
            { label: "Проверка", value: status.last_check ? new Date(status.last_check + (status.last_check.endsWith("Z") ? "" : "Z")).toLocaleString() : "—", cls: "" },
          ].map(({ label, value, cls }, i) => (
            <div key={label} className={`flex justify-between py-2.5 px-3 text-sm rounded-lg transition-colors ${i % 2 === 0 ? "bg-slate-50 dark:bg-slate-800/50" : "bg-white dark:bg-slate-800/20"} hover:bg-brand-50 dark:hover:bg-brand-950/20 border-l-[3px] ${i === 0 ? "border-emerald-400" : i === 1 ? (hasUpdate ? "border-amber-400" : "border-brand-300") : "border-transparent"}`}>
              <span className="text-slate-500 dark:text-slate-400">{label}</span>
              <span className={`font-semibold text-slate-900 dark:text-slate-100 ${cls}`}>{value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Release notes */}
      {bodySnippet && (
        <div className="card p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3">
            Описание релиза
          </h2>
          <pre className="max-h-60 overflow-y-auto text-xs leading-relaxed text-slate-600 whitespace-pre-wrap break-words dark:text-slate-300">
            {bodySnippet}
          </pre>
        </div>
      )}

      {/* Actions */}
      <div className="card p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3">
          Действия
        </h2>
        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            disabled={!hasUpdate && !updating}
            onClick={handleTrigger}
            className="btn-primary text-sm"
          >
            {updating ? (
              <span className="inline-flex items-center gap-2">
                <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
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
              className="btn-secondary text-sm"
            >
              GitHub
            </a>
          )}
        </div>

        {/* Update progress – shown immediately on click */}
        {updating && (
          <div className="mt-4 space-y-1 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800">
            {["gitpull", "build", "up"].map((stage) => {
              const idx = ["gitpull", "build", "up"].indexOf(stage);
              const currentIdx = ["gitpull", "build", "up", "done", "error"].indexOf(status.update_stage || "");
              const done = currentIdx > idx;
              const active = status.update_stage === stage;
              return (
                <div
                  key={stage}
                  className={`flex items-center gap-2 text-sm py-1 ${
                    active ? "font-semibold text-slate-900 dark:text-slate-100" :
                    done ? "text-slate-400 dark:text-slate-500" :
                    "text-slate-300 dark:text-slate-600"
                  }`}
                >
                  <span className={`inline-flex h-4 w-4 items-center justify-center rounded-full border-2 text-[10px] ${
                    done ? "border-emerald-500 bg-emerald-500 text-white" :
                    active ? "border-brand-500 bg-brand-500 text-white" :
                    "border-slate-200 dark:border-slate-600"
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
          <div className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600 dark:bg-red-950 dark:text-red-300">
            {status.update_error}
          </div>
        )}

        {actionError && (
          <div className="mt-3 rounded-xl bg-red-50 px-4 py-2 text-xs font-medium text-red-600 dark:bg-red-950 dark:text-red-300">
            {actionError}
          </div>
        )}
      </div>
    </div>
  );
}
