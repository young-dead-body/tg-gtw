import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import { formatDateTime } from "../lib/format";
import type { User } from "../lib/types";
import { useFeatures } from "../lib/features";
import { Skeleton } from "./Skeleton";

interface Session { id: string; expires_at: string; current: boolean }
export function Account({ user }: { user: User }) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("Проверяем подключение…");
  const features = useFeatures();
  const load = useCallback(async () => {
    setLoading(true);
    try { setSessions((await api.get<{ sessions: Session[] }>("/me/sessions")).sessions); setError(""); }
    catch { setError("Не удалось загрузить сессии."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/tg/_gw/status", { credentials: "same-origin", signal: controller.signal })
      .then(async (r) => {
        if (r.status === 401) return "Сессия истекла. Войдите заново.";
        if (r.status === 403) return "Доступ ограничен. Проверьте согласие и срок действия аккаунта.";
        if (!r.ok) return "Подключение к Telegram временно недоступно.";
        const body = await r.json() as { available: boolean };
        return body.available ? "Шлюз готов к подключению." : "Telegram временно недоступен. Повторите попытку позже.";
      }).then(setStatus).catch(() => { if (!controller.signal.aborted) setStatus("Не удалось связаться со шлюзом."); });
    return () => controller.abort();
  }, []);
  async function action(fn: () => Promise<unknown>) {
    setBusy(true); setError("");
    try { await fn(); await load(); }
    catch { setError("Не удалось выполнить действие. Повторите попытку."); }
    finally { setBusy(false); }
  }
  const statusOk = status.includes("готов") || status.includes("доступен");
  const statusBad = status.includes("недоступен") || status.includes("ограничен") || status.includes("истекла");
  const dotClass = statusOk ? "bg-success" : statusBad ? "bg-error" : "bg-warning";
  return <main className="mx-auto max-w-3xl space-y-6 p-3 sm:p-6">
    <div className="card">
      <p className="mb-1 font-mono text-[11px] text-muted">❯ ~/tg-gtw/account</p>
      <h1 className="text-2xl font-bold text-ink">Личный кабинет</h1>
      <p className="mt-1 font-mono text-sm font-medium text-accent">{user.email}</p>
      <p role="status" className="mt-3 flex items-center gap-2 text-sm text-ink-2">
        <span className={`inline-block h-2 w-2 rounded-full ring-2 ring-active ${dotClass}`} />
        {status}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <a href="/tg/" className="btn-primary">Открыть Telegram</a>
        {user.role === "admin" && <a className="btn-secondary" href="/">Админ-панель</a>}
      </div>
    </div>

    <section className="card">
      <h2 className="text-lg font-bold text-ink">Активные сессии</h2>
      {loading ? (
        <div className="mt-3 space-y-2" aria-busy="true" aria-label="Загрузка сессий">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between gap-4 rounded-[4px] border border-line p-3">
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-7 w-24" />
            </div>
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <p className="mt-3 text-sm text-ink-2">Активных сессий нет.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {sessions.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-4 rounded-[4px] border border-line bg-elevated p-3">
              <span className="text-sm text-ink-2">
                {s.current ? (
                  <span className="font-mono font-semibold text-accent">Это устройство</span>
                ) : (
                  "Другая сессия"
                )}{" "}
                · до <span className="font-mono text-xs">{formatDateTime(s.expires_at)}</span>
              </span>
              <button
                disabled={busy}
                className="inline-flex min-h-9 items-center rounded-[3px] border border-line bg-surface px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.04em] text-error transition-colors hover:border-error disabled:opacity-40"
                onClick={() => void action(async () => {
                  await api.del(`/me/sessions/${encodeURIComponent(s.id)}`);
                  if (s.current) window.location.assign("/");
                })}
              >
                Завершить
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        disabled={busy}
        className="btn-secondary mt-3"
        onClick={() => void action(async () => {
          await api.post("/me/sessions/revoke", {}); window.location.assign("/");
        })}
      >
        Завершить все сессии
      </button>
    </section>

    {features.telegram_bot && (
      <section className="card">
        <h2 className="text-lg font-bold text-ink">Привязка Telegram</h2>
        <p className="mt-1 text-sm text-ink-2">
          Получите код и отправьте боту в личном чате команду /link с этим кодом. Код действует 15 минут.
        </p>
        <button
          disabled={busy}
          className="btn-secondary mt-3"
          onClick={() => void action(async () => {
            const response = await api.post<{ code: string }>("/me/telegram-link", {}); setCode(response.code);
          })}
        >
          Получить код
        </button>
        {code && (
          <p className="mt-3 break-all rounded-[4px] border border-line bg-active px-3 py-2 font-mono text-sm font-bold text-accent">
            /link {code}
          </p>
        )}
      </section>
    )}

    {error && <p role="alert" className="text-sm font-medium text-error">{error}</p>}
  </main>;
}
