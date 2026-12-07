import { useCallback, useEffect, useState } from "react";
import { listStats } from "../lib/api-calls";
import { downloadCsv, printPage } from "../lib/export";
import { formatDateTime } from "../lib/format";
import type { StatsItem } from "../lib/types";

export function StatsTab() {
  const [items, setItems] = useState<StatsItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems((await listStats()).items);
      setError(null);
    } catch {
      setError("Не удалось загрузить статистику");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleExport = () => {
    downloadCsv(
      "statistics.csv",
      ["Время входа", "Пользователь", "IP", "Страна", "Город", "Браузер", "ОС", "Устройство", "Экран", "Ошибка"],
      items.map((s) => [
        s.login_at,
        s.user_id,
        s.ip,
        s.country,
        s.city,
        s.browser,
        s.os,
        s.device,
        s.screen_resolution,
        s.auth_error,
      ]),
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-bold text-slate-900">Статистика входов</h2>
        <div className="flex flex-wrap gap-1 sm:gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="btn-secondary text-xs"
          >
            CSV
          </button>
          <button
            type="button"
            onClick={printPage}
            className="btn-secondary text-xs"
          >
            PDF
          </button>
        </div>
      </div>

      {error && <p className="text-sm font-medium text-red-500">{error}</p>}

      {/* Desktop table */}
      <div className="hidden overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-card md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-4 py-2">Время</th>
              <th className="px-4 py-2">Пользователь</th>
              <th className="px-4 py-2">IP</th>
              <th className="px-4 py-2">Гео</th>
              <th className="px-4 py-2">Браузер</th>
              <th className="px-4 py-2">ОС</th>
              <th className="px-4 py-2">Устройство</th>
              <th className="px-4 py-2">Экран</th>
              <th className="px-4 py-2">Результат</th>
            </tr>
          </thead>
          <tbody>
            {items.map((s) => (
              <tr key={s.id} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-2">{formatDateTime(s.login_at)}</td>
                <td className="px-4 py-2">{s.user_id}</td>
                <td className="px-4 py-2">{s.ip}</td>
                <td className="px-4 py-2">
                  {[s.country, s.city].filter(Boolean).join(" · ") || "—"}
                </td>
                <td className="px-4 py-2">{s.browser || "—"}</td>
                <td className="px-4 py-2">{s.os || "—"}</td>
                <td className="px-4 py-2">{s.device || "—"}</td>
                <td className="px-4 py-2">{s.screen_resolution || "—"}</td>
                <td className="px-4 py-2.5">
                  {s.auth_error ? (
                    <span className="badge-error">{s.auth_error}</span>
                  ) : (
                    <span className="badge-success">успешно</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile card list */}
      <div className="flex flex-col gap-2 md:hidden">
        {items.map((s) => (
          <div key={s.id} className="card p-4">
            <div className="flex items-start justify-between">
              <div className="min-w-0">
                <p className="text-xs text-slate-400">{formatDateTime(s.login_at)}</p>
                <p className="truncate text-sm font-semibold text-slate-900">{s.user_id}</p>
                <p className="text-xs text-slate-400">
                  {[s.country, s.city].filter(Boolean).join(" · ") || "—"} · IP: {s.ip}
                </p>
                <p className="text-xs text-slate-400">
                  {[s.browser, s.os, s.device].filter(Boolean).join(" / ") || "—"}
                </p>
              </div>
              <span
                className={`badge ml-2 shrink-0 ${
                  s.auth_error ? "badge-error" : "badge-success"
                }`}
              >
                {s.auth_error ? s.auth_error : "успешно"}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
