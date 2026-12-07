import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "../lib/types";
import { logout } from "../lib/api-calls";
import { redirectToTg } from "../lib/navigation";
import { DashboardTab } from "./DashboardTab";
import { UsersTab } from "./UsersTab";
import { RequestsTab } from "./RequestsTab";
import { StatsTab } from "./StatsTab";
import { LogsTab } from "./LogsTab";
import { SettingsTab } from "./SettingsTab";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { UpdateBanner } from "./UpdateBanner";
import { UpdateTab } from "./UpdateTab";

export type AdminTab =
  | "dashboard"
  | "users"
  | "requests"
  | "stats"
  | "logs"
  | "settings"
  | "update";

const TABS: { id: AdminTab; label: string }[] = [
  { id: "dashboard", label: "Дашборд" },
  { id: "users", label: "Пользователи" },
  { id: "requests", label: "Заявки" },
  { id: "stats", label: "Статистика" },
  { id: "logs", label: "Логи" },
  { id: "settings", label: "Настройки" },
  { id: "update", label: "Обновления" },
];

interface AdminPanelProps {
  admin: User;
  onLoggedOut: () => void;
  initialTab?: AdminTab;
}

export function AdminPanel({ admin, onLoggedOut, initialTab }: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>(initialTab || "dashboard");
  const [busy, setBusy] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);

  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  // Close sidebar on outside click (mobile)
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (sidebarRef.current && !sidebarRef.current.contains(e.target as Node)) {
        setSidebarOpen(false);
      }
    };
    if (sidebarOpen) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [sidebarOpen]);

  // Close sidebar on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSidebarOpen(false);
    };
    if (sidebarOpen) document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [sidebarOpen]);

  const selectTab = (id: AdminTab) => {
    setTab(id);
    setSidebarOpen(false);
  };

  const handleLogout = async () => {
    setBusy(true);
    try {
      await logout();
    } catch {
      // выход в любом случае
    } finally {
      onLoggedOut();
    }
  };

  const renderContent = () => {
    switch (tab) {
      case "dashboard": return <DashboardTab />;
      case "users": return <UsersTab />;
      case "requests": return <RequestsTab />;
      case "stats": return <StatsTab />;
      case "logs": return <LogsTab />;
      case "settings": return <SettingsTab />;
      case "update": return <UpdateTab />;
    }
  };

  const currentLabel = TABS.find((t) => t.id === tab)?.label ?? "";
  const navItemClass = (active: boolean) =>
    `flex min-h-9 w-full items-center gap-2 rounded-[4px] border-l-2 px-3 text-left text-sm font-medium transition-colors duration-150 ${
      active
        ? "border-accent bg-active text-accent"
        : "border-transparent text-ink-2 hover:bg-hover hover:text-ink"
    }`;

  return (
    <main className="flex min-h-screen flex-col bg-bg">
      {/* Update push notification banner */}
      <UpdateBanner />

      {/* Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-surface px-3 py-2 sm:px-6 sm:py-3">
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Hamburger */}
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[4px] text-ink-2 transition-colors duration-150 hover:bg-hover hover:text-ink lg:hidden"
            aria-label={sidebarOpen ? "Закрыть меню" : "Открыть меню"}
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {sidebarOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold text-ink sm:text-lg">
              <span className="mr-1 font-mono text-accent" aria-hidden="true">❯</span>
              <span>Админ-панель</span>
            </h1>
            <p className="hidden truncate font-mono text-[11px] text-muted sm:block">
              {admin.first_name} {admin.last_name} · {admin.email}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 sm:gap-2">
          <ThemeSwitcher />
          <a href="/?account=1" className="hidden font-mono text-xs font-medium text-ink-2 underline decoration-line underline-offset-2 transition-colors hover:text-accent sm:inline">Личный кабинет</a>
          <a href="/update/" className="hidden font-mono text-xs font-medium text-ink-2 underline decoration-line underline-offset-2 transition-colors hover:text-accent sm:inline">Обновления</a>
          <button
            type="button"
            onClick={redirectToTg}
            className="hidden rounded-[4px] border border-line bg-surface px-3 py-2 font-mono text-xs font-medium text-ink-2 transition-colors duration-150 hover:border-accent hover:text-accent sm:inline"
          >
            В рабочее пространство
          </button>
          <button
            type="button"
            onClick={handleLogout}
            disabled={busy}
            className="inline-flex h-9 items-center rounded-[4px] bg-brand-900 px-3 font-mono text-xs font-semibold uppercase tracking-[0.06em] text-brand-50 transition-colors duration-150 hover:bg-brand-800 disabled:opacity-60 dark:bg-accent-400 dark:text-[#06131a] dark:hover:bg-accent-300"
          >
            {busy ? "Выход..." : "Выйти"}
          </button>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop sidebar */}
        <nav aria-label="Разделы админ-панели" className="hidden shrink-0 border-r border-line bg-surface p-2 lg:block lg:w-52">
          <ul className="flex flex-col gap-0.5">
            {TABS.map(({ id, label }) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => selectTab(id)}
                  aria-current={tab === id ? "page" : undefined}
                  className={navItemClass(tab === id)}
                >
                  <span className="w-3 text-accent" aria-hidden="true">{tab === id ? "❯" : ""}</span>
                  <span>{label}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        {/* Mobile sidebar overlay */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-[var(--color-overlay)]" onClick={closeSidebar} aria-hidden="true" />
            <div
              ref={sidebarRef}
              role="dialog"
              aria-modal="true"
              aria-label="Меню"
              className="absolute left-0 top-0 z-50 flex h-full w-[264px] flex-col border-r border-line bg-surface"
            >
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <span className="font-mono text-sm font-bold text-ink">Меню</span>
                <button
                  type="button"
                  onClick={closeSidebar}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-[4px] text-ink-2 transition-colors hover:bg-hover hover:text-ink"
                  aria-label="Закрыть меню"
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <ul className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-2">
                {TABS.map(({ id, label }) => (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => selectTab(id)}
                      aria-current={tab === id ? "page" : undefined}
                      className={`${navItemClass(tab === id)} min-h-11`}
                    >
                      <span className="w-3 text-accent" aria-hidden="true">{tab === id ? "❯" : ""}</span>
                      <span>{label}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="border-t border-line px-3 py-3">
                <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Навигация</p>
                <div className="flex flex-col gap-0.5">
                  <a href="/?account=1" className="flex min-h-11 items-center rounded-[4px] px-3 text-sm font-medium text-ink-2 transition-colors hover:bg-hover hover:text-ink">
                    Личный кабинет
                  </a>
                  <a href="/update/" className="flex min-h-11 items-center rounded-[4px] px-3 text-sm font-medium text-ink-2 transition-colors hover:bg-hover hover:text-ink">
                    Обновления
                  </a>
                  <button
                    type="button"
                    onClick={redirectToTg}
                    className="flex min-h-11 items-center rounded-[4px] px-3 text-left text-sm font-medium text-ink-2 transition-colors hover:bg-hover hover:text-ink"
                  >
                    В рабочее пространство
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Content */}
        <section className="flex-1 p-3 sm:p-6">
          {/* Mobile breadcrumb */}
          <p className="mb-2 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-muted lg:hidden">{currentLabel}</p>
          <div className="animate-fade-in">{renderContent()}</div>
        </section>
      </div>

      {/* Mobile bottom nav bar: 4 tabs + Ещё */}
      <nav aria-label="Быстрая навигация" className="sticky bottom-0 z-20 flex border-t border-line bg-surface lg:hidden">
        {TABS.slice(0, 4).map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => selectTab(id)}
            aria-current={tab === id ? "page" : undefined}
            className={`flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 px-1 py-2 text-center text-[10px] font-medium leading-tight transition-colors duration-150 ${
              tab === id
                ? "border-t-2 border-accent text-accent"
                : "border-t-2 border-transparent text-muted hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className="flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 border-t-2 border-transparent px-1 py-2 text-center text-[10px] font-medium leading-tight text-muted transition-colors duration-150 hover:text-ink"
        >
          Ещё
        </button>
      </nav>
    </main>
  );
}
