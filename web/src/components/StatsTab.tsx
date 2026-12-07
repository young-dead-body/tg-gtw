import { useCallback, useEffect, useState } from "react";
import { listStats } from "../lib/api-calls";
import { downloadCsv, printPage } from "../lib/export";
import { formatDateTime } from "../lib/format";
import type { StatsItem } from "../lib/types";
import { Skeleton, SkeletonRow } from "./Skeleton";

function StatsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Загрузка статистики">
      <div className="hidden overflow-hidden rounded-[6px] border border-line bg-surface md:block">
        <div className="border-b border-line bg-elevated px-4 py-3">
          <Skeleton className="h-3 w-36" />
        </div>
        <div className="divide-y divide-line">
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonRow key={i} columns={9} />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2 md:hidden">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="card space-y-2">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3 w-40" />
            <Skeleton className="h-4 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function StatsTab() {
  const [items, setItems] = useState<StatsItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems((await listStats()).items);
      setError(null);
    } catch {
      setError("Не удалось загрузить статистику");
    } finally {
      setLoading(false);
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
        <h2 className="font-mono text-sm font-bold uppercase tracking-[0.06em] text-ink">Статистика входов</h2>
        <div className="flex flex-wrap gap-1 sm:gap-2">
          <button type="button" onClick={handleExport} className="btn-secondary">
            CSV
          </button>
          <button type="button" onClick={printPage} className="btn-secondary">
            PDF
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-error px-3 py-2 text-sm text-error">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="font-mono text-[10px] font-semibold uppercase underline underline-offset-2">Повторить</button>
        </div>
      )}

      {loading ? (
        <StatsSkeleton />
      ) : items.length === 0 ? (
        <div className="card p-6 text-center text-sm text-ink-2">Статистики пока нет</div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-[6px] border border-line bg-surface md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-elevated font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2">Время</th>
                  <th scope="col" className="px-4 py-2">Пользователь</th>
                  <th scope="col" className="px-4 py-2">IP</th>
                  <th scope="col" className="px-4 py-2">Гео</th>
                  <th scope="col" className="px-4 py-2">Браузер</th>
                  <th scope="col" className="px-4 py-2">ОС</th>
                  <th scope="col" className="px-4 py-2">Устройство</th>
                  <th scope="col" className="px-4 py-2">Экран</th>
                  <th scope="col" className="px-4 py-2">Результат</th>
                </tr>
              </thead>
              <tbody>
                {items.map((s) => (
                  <tr key={s.id} className="border-b border-line last:border-0 hover:bg-hover">
                    <td className="px-4 py-2 font-mono text-xs">{formatDateTime(s.login_at)}</td>
                    <td className="px-4 py-2 font-mono text-xs">{s.user_id}</td>
                    <td className="px-4 py-2 font-mono text-xs">{s.ip}</td>
                    <td className="px-4 py-2">
                      {[s.country, s.city].filter(Boolean).join(" · ") || "—"}
                    </td>
                    <td className="px-4 py-2">{s.browser || "—"}</td>
                    <td className="px-4 py-2">{s.os || "—"}</td>
                    <td className="px-4 py-2">{s.device || "—"}</td>
                    <td className="px-4 py-2 font-mono text-xs">{s.screen_resolution || "—"}</td>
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
                    <p className="font-mono text-xs text-muted">{formatDateTime(s.login_at)}</p>
                    <p className="truncate font-mono text-sm font-semibold text-ink">{s.user_id}</p>
                    <p className="text-xs text-ink-2">
                      {[s.country, s.city].filter(Boolean).join(" · ") || "—"} · IP: {s.ip}
                    </p>
                    <p className="text-xs text-ink-2">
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
        </>
      )}
    </div>
  );
}
