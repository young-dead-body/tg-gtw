import { useEffect, useState, useCallback } from "react";
import { api } from "../lib/api";

interface UpdateInfo {
  current: string;
  latest: string | null;
  latest_name?: string | null;
  latest_body?: string | null;
  update_available?: boolean;
  checked_at?: string;
}

export function UpdateBanner() {
  const [info, setInfo] = useState<UpdateInfo | null>(null);
  const [dismissed, setDismissed] = useState<string>("");

  const check = useCallback(async () => {
    try {
      const data = await api.get<UpdateInfo>("/update/status");
      if (data.latest && data.current !== data.latest) {
        (data as UpdateInfo & { update_available: boolean }).update_available = true;
      }
      setInfo(data);
    } catch {
      // update endpoint недоступен — скрываем баннер
    }
  }, []);

  useEffect(() => {
    check();
    const interval = setInterval(check, 5 * 60 * 1000); // poll every 5 min
    return () => clearInterval(interval);
  }, [check]);

  if (!info || !info.latest || info.current === info.latest) return null;
  if (dismissed === info.latest) return null;

  return (
    <div
      role="alert"
      aria-live="polite"
      className="sticky top-0 z-50 flex items-center justify-between gap-3 border-b border-line bg-elevated px-3 py-2 sm:px-4"
    >
      <div className="flex min-w-0 items-center gap-2">
        <svg className="h-5 w-5 shrink-0 text-warning" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
        </svg>
        <p className="truncate text-sm font-medium text-ink">
          Доступна версия <strong className="font-mono text-warning">{info.latest}</strong>
          {info.latest_name ? ` — ${info.latest_name}` : ""}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <a
          href="/update/"
          className="inline-flex min-h-11 items-center rounded-[4px] bg-brand-900 px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-brand-50 transition-colors duration-150 hover:bg-brand-800 dark:bg-accent-400 dark:text-[#06131a] dark:hover:bg-accent-300"
        >
          Обновить
        </a>
        <button
          type="button"
          onClick={() => setDismissed(info.latest!)}
          className="inline-flex h-11 w-11 items-center justify-center rounded-[4px] text-ink-2 transition-colors duration-150 hover:bg-hover hover:text-ink"
          aria-label="Скрыть уведомление"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}
