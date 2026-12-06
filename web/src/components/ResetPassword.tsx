import { useEffect, useState } from "react";
import { api, ApiClientError } from "../lib/api";

export function ResetPassword({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => {
    // Bootstrap CSRF before the first anonymous POST.
    void api.get("/consent").catch(() => setError("Сервис недоступен. Повторите попытку позже."));
  }, []);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (password !== confirm) { setError("Пароли не совпадают"); return; }
    setBusy(true); setError("");
    try {
      await api.post("/password/reset", { token, password });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiClientError && err.status === 400
        ? "Ссылка недействительна или истекла. Запросите новую у бота."
        : err instanceof ApiClientError && err.status === 409
          ? "Этот пароль уже использовался. Выберите другой."
          : "Не удалось изменить пароль. Повторите попытку позже.");
    } finally { setBusy(false); }
  }
  return <main className="flex min-h-screen items-center justify-center bg-gradient-hero p-4">
    <section className="w-full max-w-md animate-scale-in">
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Установка пароля</h1>
        {done ? (
          <div className="mt-4">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
              <svg className="h-7 w-7 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
              </svg>
            </div>
            <p className="text-center text-slate-600">
              Пароль изменён, прежние сессии завершены.{" "}
              <a className="font-semibold text-brand-600 underline decoration-brand-300 underline-offset-2 hover:text-brand-700" href="/">Войти</a>
            </p>
          </div>
        ) : (
          <form onSubmit={(e) => void submit(e)} className="mt-4 space-y-4">
            <p className="text-sm text-slate-500">Ссылка действует 15 минут и используется один раз.</p>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Новый пароль</span>
              <input className="input-field" type="password" autoComplete="new-password" minLength={8} maxLength={1024} required value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Повторите пароль</span>
              <input className="input-field" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </label>
            <button disabled={busy} className="btn-primary">{busy ? "Сохранение…" : "Установить пароль"}</button>
          </form>
        )}
        {error && <p role="alert" className="mt-3 text-sm font-medium text-red-500">{error}</p>}
      </div>
    </section>
  </main>;
}
