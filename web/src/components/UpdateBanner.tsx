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
      className="animate-slide-up sticky top-0 z-50 flex items-center justify-between gap-3 border-b border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 px-4 py-2.5 shadow-sm backdrop-blur-sm dark:border-amber-800 dark:from-amber-950 dark:to-orange-950"
    >
      <div className="flex items-center gap-2 min-w-0">
        <svg className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
        </svg>
        <p className="text-sm font-medium text-amber-800 dark:text-amber-200 truncate">
          Доступна версия <strong>{info.latest}</strong>
          {info.latest_name ? ` — ${info.latest_name}` : ""}
        </p>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <a
          href="/update/"
          className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-600"
        >
          Обновить
        </a>
        <button
          type="button"
          onClick={() => setDismissed(info.latest!)}
          className="rounded-lg p-1.5 text-amber-500 transition-colors hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900"
          aria-label="Скрыть уведомление"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}
