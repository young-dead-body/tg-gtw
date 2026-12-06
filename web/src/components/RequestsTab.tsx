import { useCallback, useEffect, useState } from "react";
import { listRegistrationRequests, reviewRegistrationRequest } from "../lib/api-calls";
import { useFeatures } from "../lib/features";
import type { RegistrationRequestItem } from "../lib/types";

export function RequestsTab() {
  const { telegram_bot: telegramEnabled } = useFeatures();
  const [requests, setRequests] = useState<RegistrationRequestItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setRequests((await listRegistrationRequests()).requests);
      setError(null);
    } catch {
      setError("Не удалось загрузить заявки");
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

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-slate-900">
        Заявки на доступ {pending.length > 0 && <span className="ml-1 text-brand-500">({pending.length})</span>}
      </h2>

      {error && <p className="text-sm font-medium text-red-500">{error}</p>}

      {/* Desktop table */}
      <div className="hidden overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-card md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-4 py-2">ФИО</th>
              <th className="px-4 py-2">Email</th>
              {telegramEnabled && <th className="px-4 py-2">Telegram</th>}
              <th className="px-4 py-2">Отдел / Должность</th>
              <th className="px-4 py-2">Причина</th>
              <th className="px-4 py-2">Статус</th>
              <th className="px-4 py-2">Действия</th>
            </tr>
          </thead>
          <tbody>
            {requests.map((r) => (
              <tr key={r.id} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-2">
                  {r.last_name} {r.first_name}
                </td>
                <td className="px-4 py-2">{r.email}</td>
                {telegramEnabled && <td className="px-4 py-2">{r.telegram || "—"}</td>}
                <td className="px-4 py-2">
                  {[r.department, r.position].filter(Boolean).join(" / ") || "—"}
                </td>
                <td className="px-4 py-2">{r.reason || "—"}</td>
                <td className="px-4 py-2.5">
                  {r.status === "pending" ? (
                    <span className="badge-warning">на рассмотрении</span>
                  ) : r.status === "approved" ? (
                    <span className="badge-success">одобрена</span>
                  ) : (
                    <span className="badge-error">отклонена</span>
                  )}
                </td>
                <td className="px-4 py-2.5">
                  {r.status === "pending" ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleReview(r, "approved")}
                        className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-600 transition-colors hover:bg-emerald-100 disabled:opacity-40"
                      >
                        Одобрить
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleReview(r, "rejected")}
                        className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-medium text-red-600 transition-colors hover:bg-red-100 disabled:opacity-40"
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
                <p className="truncate text-sm font-semibold text-slate-900">
                  {r.last_name} {r.first_name}
                </p>
                <p className="text-xs text-slate-400">{r.email}</p>
                {telegramEnabled && r.telegram && <p className="text-xs text-slate-400">{r.telegram}</p>}
                <p className="text-xs text-slate-400">
                  {[r.department, r.position].filter(Boolean).join(" / ") || "—"}
                </p>
                {r.reason && <p className="mt-1 text-xs text-slate-400">Причина: {r.reason}</p>}
              </div>
              <span
                className={`badge ml-2 shrink-0 ${
                  r.status === "pending"
                    ? "badge-warning"
                    : r.status === "approved"
                      ? "badge-success"
                      : "badge-error"
                }`}
              >
                {r.status === "pending" ? "на рассмотрении" : r.status === "approved" ? "одобрена" : "отклонена"}
              </span>
            </div>
            {r.status === "pending" && (
              <div className="mt-2 flex gap-2 border-t border-slate-100 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleReview(r, "approved")}
                  className="flex-1 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-600 transition-colors hover:bg-emerald-100 disabled:opacity-40"
                >
                  Одобрить
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleReview(r, "rejected")}
                  className="flex-1 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 transition-colors hover:bg-red-100 disabled:opacity-40"
                >
                  Отклонить
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
