interface LandingProps {
  onLogin: () => void;
  onRegister: () => void;
  loginEnabled: boolean;
}

export function Landing({ onLogin, onRegister, loginEnabled }: LandingProps) {
  return (
    <main className="flex min-h-screen flex-col bg-bg">
      {/* Hero */}
      <section className="grid-bg relative flex flex-1 flex-col items-center justify-center px-3 pb-20 pt-16 text-center sm:px-6">
        <div className="relative z-10 max-w-xl">
          {/* Brand label */}
          <div className="mb-6 inline-flex items-center gap-2 rounded-[3px] border border-line bg-surface px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-2">
            <span className="inline-flex h-1.5 w-1.5 rounded-full bg-accent ring-2 ring-active" />
            Безопасная инфраструктура
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-ink sm:text-5xl lg:text-6xl">
            Корпоративный{" "}
            <span className="text-accent">доступ к инфраструктуре</span>
          </h1>

          <p className="mt-5 text-base leading-relaxed text-ink-2 sm:text-lg">
            Единое защищённое окно для авторизованных сотрудников.
            Маршрутизация трафика, аудит всех действий и полное соответствие 152‑ФЗ.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            {loginEnabled && (
              <button type="button" onClick={onLogin} className="btn-primary w-full sm:w-auto">
                Войти
              </button>
            )}
            {loginEnabled && (
              <button type="button" onClick={onRegister} className="btn-secondary w-full sm:w-auto">
                Регистрация
              </button>
            )}
            {!loginEnabled && (
              <p className="text-sm font-medium text-muted">
                Ознакомьтесь с согласием для продолжения
              </p>
            )}
          </div>

          <p className="mt-4 text-[11px] font-medium text-muted">
            Регистрация доступна только для сотрудников с&nbsp;корпоративным e‑mail
          </p>
        </div>
      </section>

      {/* Feature grid */}
      <section className="border-t border-line bg-surface px-3 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-4 text-center font-mono text-xs font-semibold uppercase tracking-[0.14em] text-muted">
            Ключевые возможности
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
              <div key={f.title} className="card transition-colors duration-150 hover:border-accent">
                <div className="mb-3 inline-flex rounded-[4px] border border-line bg-active p-2 text-accent">
                  {f.icon}
                </div>
                <h3 className="mb-1 text-sm font-bold text-ink">{f.title}</h3>
                <p className="text-xs leading-relaxed text-ink-2">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-line px-4 py-6 text-center">
        <p className="font-mono text-[11px] font-medium text-muted">
          Corporate Gateway · v0.1.0
        </p>
      </footer>
    </main>
  );
}
