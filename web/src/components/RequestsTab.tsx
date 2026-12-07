import { useCallback, useEffect, useState } from "react";
import { listRegistrationRequests, reviewRegistrationRequest } from "../lib/api-calls";
import { useFeatures } from "../lib/features";
import type { RegistrationRequestItem } from "../lib/types";
import { Skeleton, SkeletonRow } from "./Skeleton";

function RequestsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Загрузка заявок">
      <div className="hidden overflow-hidden rounded-[6px] border border-line bg-surface md:block">
        <div className="border-b border-line bg-elevated px-4 py-3">
          <Skeleton className="h-3 w-28" />
        </div>
        <div className="divide-y divide-line">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonRow key={i} columns={6} />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2 md:hidden">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="card space-y-2">
            <div className="flex items-start justify-between gap-2">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-4 w-20" />
            </div>
            <Skeleton className="h-3 w-40" />
            <Skeleton className="h-3 w-28" />
            <div className="flex gap-2 pt-2">
              <Skeleton className="h-8 flex-1" />
              <Skeleton className="h-8 flex-1" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function RequestsTab() {
  const { telegram_bot: telegramEnabled } = useFeatures();
  const [requests, setRequests] = useState<RegistrationRequestItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRequests((await listRegistrationRequests()).requests);
      setError(null);
    } catch {
      setError("Не удалось загрузить заявки");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleReview = async (request: RegistrationRequestItem, status: "approved" | "rejected") => {
    if (status === "rejected" && !window.confirm(`Отклонить заявку ${request.email}?`)) return;
    setBusy(true);
    setError(null);
    try {
      await reviewRegistrationRequest(request.id, status);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось обработать заявку");
    } finally {
      setBusy(false);
    }
  };

  const pending = requests.filter((r) => r.status === "pending");
  const statusClass = (status: string) =>
    status === "pending" ? "badge-warning" : status === "approved" ? "badge-success" : "badge-error";
  const statusLabel = (status: string) =>
    status === "pending" ? "на рассмотрении" : status === "approved" ? "одобрена" : "отклонена";

  return (
    <div className="space-y-4">
      <h2 className="font-mono text-sm font-bold uppercase tracking-[0.06em] text-ink">
        Заявки на доступ {pending.length > 0 && <span className="ml-1 text-accent">({pending.length})</span>}
      </h2>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-error px-3 py-2 text-sm text-error">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="font-mono text-[10px] font-semibold uppercase underline underline-offset-2">Повторить</button>
        </div>
      )}

      {loading ? (
        <RequestsSkeleton />
      ) : requests.length === 0 ? (
        <div className="card p-6 text-center text-sm text-ink-2">Заявок нет</div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-[6px] border border-line bg-surface md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-elevated font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2">ФИО</th>
                  <th scope="col" className="px-4 py-2">Email</th>
                  {telegramEnabled && <th scope="col" className="px-4 py-2">Telegram</th>}
                  <th scope="col" className="px-4 py-2">Отдел / Должность</th>
                  <th scope="col" className="px-4 py-2">Причина</th>
                  <th scope="col" className="px-4 py-2">Статус</th>
                  <th scope="col" className="px-4 py-2">Действия</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id} className="border-b border-line last:border-0 hover:bg-hover">
                    <td className="px-4 py-2">
                      {r.last_name} {r.first_name}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs">{r.email}</td>
                    {telegramEnabled && <td className="px-4 py-2 font-mono text-xs">{r.telegram || "—"}</td>}
                    <td className="px-4 py-2">
                      {[r.department, r.position].filter(Boolean).join(" / ") || "—"}
                    </td>
                    <td className="px-4 py-2 text-ink-2">{r.reason || "—"}</td>
                    <td className="px-4 py-2.5">
                      <span className={statusClass(r.status)}>{statusLabel(r.status)}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      {r.status === "pending" ? (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleReview(r, "approved")}
                            className="inline-flex min-h-8 items-center rounded-[3px] border border-line bg-surface px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.04em] text-success transition-colors hover:border-success disabled:opacity-40"
                          >
                            Одобрить
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleReview(r, "rejected")}
                            className="inline-flex min-h-8 items-center rounded-[3px] border border-line bg-surface px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.04em] text-error transition-colors hover:border-error disabled:opacity-40"
                          >
                            Отклонить
                          </button>
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile card list */}
          <div className="flex flex-col gap-2 md:hidden">
            {requests.map((r) => (
              <div key={r.id} className="card p-4">
                <div className="flex items-start justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      {r.last_name} {r.first_name}
                    </p>
                    <p className="font-mono text-xs text-ink-2">{r.email}</p>
                    {telegramEnabled && r.telegram && <p className="font-mono text-xs text-muted">{r.telegram}</p>}
                    <p className="text-xs text-ink-2">
                      {[r.department, r.position].filter(Boolean).join(" / ") || "—"}
                    </p>
                    {r.reason && <p className="mt-1 text-xs text-muted">Причина: {r.reason}</p>}
                  </div>
                  <span className={`${statusClass(r.status)} ml-2 shrink-0`}>
                    {statusLabel(r.status)}
                  </span>
                </div>
                {r.status === "pending" && (
                  <div className="mt-2 flex gap-2 border-t border-line pt-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleReview(r, "approved")}
                      className="inline-flex min-h-11 flex-1 items-center justify-center rounded-[3px] border border-line bg-surface px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.04em] text-success transition-colors hover:border-success disabled:opacity-40"
                    >
                      Одобрить
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleReview(r, "rejected")}
                      className="inline-flex min-h-11 flex-1 items-center justify-center rounded-[3px] border border-line bg-surface px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.04em] text-error transition-colors hover:border-error disabled:opacity-40"
                    >
                      Отклонить
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
