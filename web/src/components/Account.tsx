import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import { formatDateTime } from "../lib/format";
import type { User } from "../lib/types";
import { useFeatures } from "../lib/features";

interface Session { id: string; expires_at: string; current: boolean }
export function Account({ user }: { user: User }) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("Проверяем подключение…");
  const features = useFeatures();
  const load = useCallback(async () => {
    try { setSessions((await api.get<{ sessions: Session[] }>("/me/sessions")).sessions); setError(""); }
    catch { setError("Не удалось загрузить сессии."); }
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
  return <main className="mx-auto max-w-3xl space-y-6 p-6">
    <div className="card p-6">
      <h1 className="text-2xl font-bold text-slate-900">Личный кабинет</h1>
      <p className="mt-1 text-sm font-medium text-brand-600">{user.email}</p>
      <p role="status" className="mt-3 flex items-center gap-2 text-sm text-slate-500">
        <span className={`inline-block h-2 w-2 rounded-full ${status.includes("готов") || status.includes("доступен") ? "bg-emerald-500" : status.includes("недоступен") || status.includes("ограничен") || status.includes("истекла") ? "bg-red-500" : "bg-amber-500"}`} />
        {status}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <a href="/tg/" className="btn-primary text-sm">Открыть Telegram</a>
        {user.role === "admin" && <a className="btn-secondary text-sm" href="/">Админ-панель</a>}
      </div>
    </div>

    <section className="card p-6">
      <h2 className="text-lg font-bold text-slate-900">Активные сессии</h2>
      <ul className="mt-3 space-y-2">
        {sessions.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 bg-slate-50/50 p-3">
            <span className="text-sm text-slate-600">
              {s.current ? (
                <span className="font-semibold text-brand-600">Это устройство</span>
              ) : (
                "Другая сессия"
              )}{" "}
              · до {formatDateTime(s.expires_at)}
            </span>
            <button
              disabled={busy}
              className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-100 disabled:opacity-40"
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
      <button
        disabled={busy}
        className="btn-secondary mt-3 text-sm"
        onClick={() => void action(async () => {
          await api.post("/me/sessions/revoke", {}); window.location.assign("/");
        })}
      >
        Завершить все сессии
      </button>
    </section>

    {features.telegram_bot && (
      <section className="card p-6">
        <h2 className="text-lg font-bold text-slate-900">Привязка Telegram</h2>
        <p className="mt-1 text-sm text-slate-500">
          Получите код и отправьте боту в личном чате команду /link с этим кодом. Код действует 15 минут.
        </p>
        <button
          disabled={busy}
          className="btn-secondary mt-3 text-sm"
          onClick={() => void action(async () => {
            const response = await api.post<{ code: string }>("/me/telegram-link", {}); setCode(response.code);
          })}
        >
          Получить код
        </button>
        {code && (
          <p className="mt-3 break-all rounded-xl bg-brand-50 px-4 py-2.5 font-mono text-sm font-bold text-brand-700">
            /link {code}
          </p>
        )}
      </section>
    )}

    {error && <p role="alert" className="text-sm font-medium text-red-500">{error}</p>}
  </main>;
}
