import { useState } from "react";
import type { FormEvent } from "react";
import { ApiClientError } from "../lib/api";
import { login } from "../lib/api-calls";
import type { LoginResponse } from "../lib/types";
import { Skeleton } from "./Skeleton";

const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  "invalid credentials": "Неверный email или пароль",
  "account is disabled": "Учётная запись отключена",
  "account is blocked": "Учётная запись заблокирована",
  "access expired": "Срок доступа истёк",
  password_expired: "Пароль истёк. Обратитесь к администратору",
};

interface LoginFormProps {
  onSuccess: (result: LoginResponse) => void;
  onBack: () => void;
}

export function LoginForm({ onSuccess, onBack }: LoginFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      // Разрешение экрана передаётся для статистики входа (ТЗ §12).
      const screen = `${window.screen.width}x${window.screen.height}`;
      const res = await login(email.trim(), password, { "X-Screen-Resolution": screen });
      onSuccess(res);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(LOGIN_ERROR_MESSAGES[err.message] ?? err.message);
      } else {
        setError("Не удалось подключиться к серверу");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-3 sm:px-4">
      <div className="w-full max-w-[360px] animate-fade-in">
        <div className="card p-5 sm:p-6">
          {/* Back button */}
          <button type="button" onClick={onBack} className="btn-ghost mb-4 -ml-2">
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
            </svg>
            На главную
          </button>

          <div className="mb-6">
            <p className="mb-1 font-mono text-[11px] text-muted">❯ ~/tg-gtw/login</p>
            <h1 className="text-2xl font-bold text-ink">С возвращением</h1>
            <p className="mt-1 text-sm text-ink-2">
              Войдите, чтобы продолжить работу
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Email</span>
              <div className="relative">
                <svg className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75" />
                </svg>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="username"
                  required
                  aria-invalid={!!error}
                  aria-describedby={error ? "login-error" : undefined}
                  className="input-field pl-10"
                  placeholder="you@company.com"
                />
              </div>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Пароль</span>
              <div className="relative">
                <svg className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
                </svg>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                  aria-invalid={!!error}
                  aria-describedby={error ? "login-error" : undefined}
                  className="input-field pl-10"
                  placeholder="••••••••"
                />
              </div>
            </label>

            {error && (
              <div id="login-error" role="alert" className="rounded-[4px] border border-error px-3 py-2 text-sm font-medium text-error">
                {error}
              </div>
            )}

            {submitting ? (
              <div className="mt-2 space-y-2" aria-busy="true" aria-label="Выполняется вход">
                <Skeleton className="h-10 w-full" />
                <p className="text-center font-mono text-[11px] text-muted">вход…</p>
              </div>
            ) : (
              <button type="submit" className="btn-primary mt-2">
                Войти
              </button>
            )}
          </form>
        </div>
      </div>
    </main>
  );
}
