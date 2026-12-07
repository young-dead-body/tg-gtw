import { useCallback, useEffect, useState } from "react";
import { listLogs } from "../lib/api-calls";
import { downloadCsv, printPage } from "../lib/export";
import { formatDateTime } from "../lib/format";
import type { LogItem } from "../lib/types";
import { Skeleton, SkeletonRow } from "./Skeleton";

const ACTIONS = [
  "login.success",
  "login.failed",
  "logout",
  "password.changed",
  "registration.requested",
  "registration.approved",
  "registration.rejected",
  "user.created",
  "user.updated",
  "user.deleted",
  "consent.accepted",
  "credentials.issued",
  "settings.updated",
];

function LogsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Загрузка логов">
      <div className="hidden overflow-hidden rounded-[6px] border border-line bg-surface md:block">
        <div className="border-b border-line bg-elevated px-4 py-3">
          <Skeleton className="h-3 w-28" />
        </div>
        <div className="divide-y divide-line">
          {Array.from({ length: 10 }).map((_, i) => (
            <SkeletonRow key={i} columns={6} />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2 md:hidden">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="card space-y-2">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3 w-40" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function LogsTab() {
  const [items, setItems] = useState<LogItem[]>([]);
  const [action, setAction] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems((await listLogs(100, 0, action)).items);
      setError(null);
    } catch {
      setError("Не удалось загрузить логи");
    } finally {
      setLoading(false);
    }
  }, [action]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleExport = () => {
    downloadCsv(
      "audit-log.csv",
      ["Время", "Пользователь", "Действие", "Сущность", "ID сущности", "IP", "User-Agent"],
      items.map((l) => [
        l.created_at,
        l.user_id ?? "",
        l.action,
        l.entity_type,
        l.entity_id,
        l.ip,
        l.user_agent,
      ]),
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-mono text-sm font-bold uppercase tracking-[0.06em] text-ink">Аудит-лог</h2>
        <div className="flex flex-wrap gap-1 sm:gap-2">
          <select
            value={action}
            onChange={(e) => setAction(e.target.value)}
            aria-label="Фильтр по действию"
            className="input-field w-auto"
          >
            <option value="">Все действия</option>
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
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
        <LogsSkeleton />
      ) : items.length === 0 ? (
        <div className="card p-6 text-center text-sm text-ink-2">Логов пока нет</div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-[6px] border border-line bg-surface md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-elevated font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2">Время</th>
                  <th scope="col" className="px-4 py-2">Пользователь</th>
                  <th scope="col" className="px-4 py-2">Действие</th>
                  <th scope="col" className="px-4 py-2">Сущность</th>
                  <th scope="col" className="px-4 py-2">IP</th>
                  <th scope="col" className="px-4 py-2">Детали</th>
                </tr>
              </thead>
              <tbody>
                {items.map((l) => (
                  <tr key={l.id} className="border-b border-line last:border-0 hover:bg-hover">
                    <td className="px-4 py-2 font-mono text-xs">{formatDateTime(l.created_at)}</td>
                    <td className="px-4 py-2 font-mono text-xs">{l.user_id ?? "—"}</td>
                    <td className="px-4 py-2 font-mono text-xs">{l.action}</td>
                    <td className="px-4 py-2">
                      {l.entity_type}
                      {l.entity_id ? ` · ${l.entity_id}` : ""}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs">{l.ip || "—"}</td>
                    <td className="max-w-[280px] truncate px-4 py-2 font-mono text-[10px] text-ink-2">{JSON.stringify(l.details)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile card list */}
          <div className="flex flex-col gap-2 md:hidden">
            {items.map((l) => (
              <div key={l.id} className="card p-4">
                <div className="flex items-start justify-between">
                  <div className="min-w-0">
                    <p className="font-mono text-xs text-muted">{formatDateTime(l.created_at)}</p>
                    <p className="font-mono text-sm font-semibold text-ink">{l.action}</p>
                    <p className="text-xs text-ink-2">
                      {l.user_id ?? "—"} · {l.entity_type}{l.entity_id ? ` #${l.entity_id}` : ""}
                    </p>
                    <p className="font-mono text-xs text-ink-2">{l.ip || "—"}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
