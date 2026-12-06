import { useState } from "react";
import type { FormEvent } from "react";
import { ApiClientError } from "../lib/api";
import { login } from "../lib/api-calls";
import type { LoginResponse } from "../lib/types";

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
    <main className="flex min-h-screen items-center justify-center bg-gradient-hero px-4">
      <div className="w-full max-w-sm animate-scale-in">
        <div className="card p-6 sm:p-8">
          {/* Back button */}
          <button
            type="button"
            onClick={onBack}
            className="btn-ghost mb-4 -ml-2 text-xs"
          >
            <svg className="mr-1 h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
            </svg>
            На главную
          </button>

          <div className="mb-6">
            <h1 className="text-2xl font-bold text-slate-900">С возвращением</h1>
            <p className="mt-1 text-sm text-slate-500">
              Войдите, чтобы продолжить работу
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Email</span>
              <div className="relative">
                <svg className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75" />
                </svg>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="username"
                  required
                  className="input-field pl-10"
                  placeholder="you@company.com"
                />
              </div>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Пароль</span>
              <div className="relative">
                <svg className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
                </svg>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                  className="input-field pl-10"
                  placeholder="••••••••"
                />
              </div>
            </label>

            {error && (
              <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary mt-2"
            >
              {submitting ? (
                <>
                  <svg className="mr-2 h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Вход...
                </>
              ) : (
                "Войти"
              )}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
