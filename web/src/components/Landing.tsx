interface LandingProps {
  onLogin: () => void;
  onRegister: () => void;
  loginEnabled: boolean;
}

export function Landing({ onLogin, onRegister, loginEnabled }: LandingProps) {
  return (
    <main className="flex min-h-screen flex-col bg-[var(--color-bg)]">
      {/* Hero */}
      <section className="relative flex flex-1 flex-col items-center justify-center px-4 pb-20 pt-16 text-center">
        {/* Background decoration */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-40 left-1/2 h-[600px] w-[800px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-brand-100/40 via-transparent to-transparent dark:from-brand-900/20" />
        </div>

        <div className="relative z-10 max-w-xl">
          {/* Brand pill */}
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50/80 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-brand-600 backdrop-blur-sm dark:border-brand-800 dark:bg-brand-950/60 dark:text-brand-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-500" />
            </span>
            Безопасная инфраструктура
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 sm:text-5xl lg:text-6xl">
            Корпоративный
            {" "}
            <span className="text-gradient">доступ к инфраструктуре</span>
          </h1>

          <p className="mt-5 text-base leading-relaxed text-slate-500 dark:text-slate-400 sm:text-lg">
            Единое защищённое окно для авторизованных сотрудников.
            Маршрутизация трафика, аудит всех действий и полное соответствие 152‑ФЗ.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            {loginEnabled && (
              <button
                type="button"
                onClick={onLogin}
                className="btn-primary text-base px-8 py-3 rounded-xl font-semibold shadow-lg shadow-brand-500/25 transition-all hover:shadow-xl hover:shadow-brand-500/30 hover:-translate-y-0.5 active:translate-y-0"
              >
                Войти
              </button>
            )}
            {loginEnabled && (
              <button
                type="button"
                onClick={onRegister}
                className="rounded-xl border-2 border-slate-200 bg-white px-8 py-3 text-base font-semibold text-slate-700 transition-all hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-brand-500 dark:hover:bg-brand-900 dark:hover:text-brand-400"
              >
                Регистрация
              </button>
            )}
            {!loginEnabled && (
              <p className="text-sm font-medium text-slate-400 dark:text-slate-500">
                Ознакомьтесь с согласием для продолжения
              </p>
            )}
          </div>

          <p className="mt-4 text-[11px] font-medium text-slate-350 dark:text-slate-500">
            Регистрация доступна только для сотрудников с&nbsp;корпоративным e‑mail
          </p>
        </div>
      </section>

      {/* Feature grid */}
      <section className="border-t border-slate-100 bg-white/60 px-4 py-12 backdrop-blur-sm dark:border-slate-700/30 dark:bg-slate-900/40 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-2 text-center text-xs font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
            Ключевые возможности
          </h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                title: "Сквозной аудит",
                desc: "Каждое действие фиксируется. Полная картина: кто, когда, откуда заходил.",
                icon: (
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m5.231 13.481L15 17.25m-4.5-15H5.625c-.621 0-1.125.504-1.125 1.125v16.5c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Zm3.75 11.625a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z" />
                  </svg>
                ),
              },
              {
                title: "152‑ФЗ",
                desc: "Согласия хранятся в PostgreSQL. Персональные данные не покидают контур компании.",
                icon: (
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z" />
                  </svg>
                ),
              },
              {
                title: "SOCKS5 egress",
                desc: "Весь трафик Telegram Web проходит через корпоративный контур. Ни одного прямого соединения наружу.",
                icon: (
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 0 0 8.716-6.747M12 21a9.004 9.004 0 0 1-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 0 1 7.843 4.582M12 3a8.997 8.997 0 0 0-7.843 4.582m15.686 0A11.953 11.953 0 0 1 12 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0 1 21 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0 1 12 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 0 1 3 12c0-1.605.42-3.113 1.157-4.418" />
                  </svg>
                ),
              },
              {
                title: "Admin dashboard",
                desc: "Полный контроль: пользователи, заявки, аудит, метрики Prometheus, бэкапы.",
                icon: (
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6Zm0 9.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6Zm0 9.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z" />
                  </svg>
                ),
              },
            ].map((f) => (
              <div
                key={f.title}
                className="group rounded-2xl border border-slate-100 bg-white p-5 transition-all hover:border-brand-200 hover:shadow-lg hover:shadow-brand-500/5 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-brand-700"
              >
                <div className="mb-3 inline-flex rounded-xl bg-brand-50 p-2 text-brand-600 transition-colors group-hover:bg-brand-100 dark:bg-brand-950 dark:text-brand-400 dark:group-hover:bg-brand-900">
                  {f.icon}
                </div>
                <h3 className="mb-1 text-sm font-bold text-slate-900 dark:text-slate-100">{f.title}</h3>
                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-100 px-4 py-6 text-center dark:border-slate-700/30">
        <p className="text-[11px] font-medium text-slate-350 dark:text-slate-500">
          Corporate Gateway · v0.1.0
        </p>
      </footer>
    </main>
  );
}
