interface LandingProps {
  onLogin: () => void;
  onRegister: () => void;
  loginEnabled: boolean;
}

export function Landing({ onLogin, onRegister, loginEnabled }: LandingProps) {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-hero px-4">
      {/* Decorative blobs */}
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 animate-pulse rounded-full bg-brand-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 animate-pulse rounded-full bg-violet-300/30 blur-3xl" />

      <div className="animate-fade-in relative z-10 w-full max-w-xl text-center">
        {/* Logo / icon */}
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-violet-600 shadow-glow">
          <svg className="h-8 w-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 20.97a5.969 5.969 0 0 1-.474-.065 4.48 4.48 0 0 0 .978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25Z" />
          </svg>
        </div>

        <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
          Корпоративный{" "}
          <span className="text-gradient">Telegram</span>
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-slate-500">
          Безопасный доступ для авторизованных сотрудников.{" "}
          <span className="hidden sm:inline">Все действия аудируются и защищены.</span>
        </p>

        {/* Feature pills */}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {["🔐 Сквозной аудит", "⚡ Мгновенный доступ", "🛡️ GDPR-совместимость"].map((f) => (
            <span key={f} className="rounded-full border border-brand-100 bg-white/60 px-3 py-1 text-xs font-medium text-brand-700 backdrop-blur-sm">
              {f}
            </span>
          ))}
        </div>

        {!loginEnabled && (
          <div className="mt-8 animate-slide-up rounded-2xl border border-amber-200 bg-amber-50/80 p-4 backdrop-blur-sm">
            <p className="text-sm font-medium text-amber-800">
              ⚠️ Примите согласие на обработку персональных данных, чтобы получить доступ к входу.
            </p>
          </div>
        )}

        {loginEnabled && (
          <div className="mt-8 flex animate-slide-up flex-col justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onLogin}
              className="btn-primary text-base"
            >
              <svg className="mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15m3 0 3-3m0 0-3-3m3 3H9" />
              </svg>
              Войти
            </button>
            <button
              type="button"
              onClick={onRegister}
              className="btn-secondary text-base"
            >
              <svg className="mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M18 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0ZM3 19.235v-.11a6.375 6.375 0 0 1 12.75 0v.109A12.318 12.318 0 0 1 9.374 21c-2.331 0-4.512-.645-6.374-1.766Z" />
              </svg>
              Регистрация
            </button>
          </div>
        )}
      </div>

      {/* Footer */}
      <p className="relative z-10 mt-12 text-xs text-slate-400">
        Corporate Gateway · v0.1.0
      </p>
    </main>
  );
}
