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

export type AdminTab =
  | "dashboard"
  | "users"
  | "requests"
  | "stats"
  | "logs"
  | "settings";

const TABS: { id: AdminTab; label: string }[] = [
  { id: "dashboard", label: "Дашборд" },
  { id: "users", label: "Пользователи" },
  { id: "requests", label: "Заявки" },
  { id: "stats", label: "Статистика" },
  { id: "logs", label: "Логи" },
  { id: "settings", label: "Настройки" },
];

interface AdminPanelProps {
  admin: User;
  onLoggedOut: () => void;
}

export function AdminPanel({ admin, onLoggedOut }: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>("dashboard");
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
    }
  };

  const currentLabel = TABS.find((t) => t.id === tab)?.label ?? "";

  return (
    <main className="flex min-h-screen flex-col bg-gradient-to-br from-slate-50 to-brand-50/30">
      {/* Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/20 bg-white/80 px-3 py-2 backdrop-blur-xl sm:px-6 sm:py-3">
        <div className="flex items-center gap-2 sm:gap-0">
          {/* Hamburger */}
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="rounded-xl p-2 text-slate-500 transition-colors hover:bg-slate-100 lg:hidden"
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
            <h1 className="truncate text-base font-bold text-slate-900 sm:text-lg">
              <span className="text-gradient">Админ-панель</span>
            </h1>
            <p className="hidden text-xs text-slate-400 sm:block">
              {admin.first_name} {admin.last_name} · {admin.email}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 sm:gap-2">
          <a href="/?account=1" className="hidden text-sm font-medium text-brand-600 underline decoration-brand-300 underline-offset-2 transition-colors hover:text-brand-700 sm:inline">Личный кабинет</a>
          <a href="/update/" className="hidden text-sm font-medium text-brand-600 underline decoration-brand-300 underline-offset-2 transition-colors hover:text-brand-700 sm:inline">Обновления</a>
          <button
            type="button"
            onClick={redirectToTg}
            className="hidden rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-600 transition-all hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 sm:inline sm:px-3 sm:text-sm"
          >
            В рабочее пространство
          </button>
          <button
            type="button"
            onClick={handleLogout}
            disabled={busy}
            className="rounded-xl bg-slate-800 px-2 py-1.5 text-xs font-semibold text-white transition-all hover:bg-slate-700 active:scale-[0.97] disabled:opacity-60 sm:px-3 sm:text-sm"
          >
            {busy ? "Выход..." : "Выйти"}
          </button>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop sidebar */}
        <nav className="hidden shrink-0 border-r border-white/20 bg-white/60 p-3 backdrop-blur-sm lg:block lg:w-52">
          <ul className="flex flex-col gap-1">
            {TABS.map(({ id, label }) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => selectTab(id)}
                  className={`w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-all duration-200 ${
                    tab === id
                      ? "bg-gradient-to-r from-brand-500 to-brand-600 text-white shadow-md shadow-brand-500/20"
                      : "text-slate-600 hover:bg-brand-50 hover:text-brand-700"
                  }`}
                >
                  {label}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        {/* Mobile sidebar overlay */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={closeSidebar} />
            <div
              ref={sidebarRef}
              className="absolute left-0 top-0 z-50 h-full w-64 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <span className="text-sm font-bold text-slate-700">Меню</span>
                <button
                  type="button"
                  onClick={closeSidebar}
                  className="rounded-xl p-1.5 text-slate-400 transition-colors hover:bg-slate-100"
                  aria-label="Закрыть меню"
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <ul className="flex flex-col gap-1 p-3">
                {TABS.map(({ id, label }) => (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => selectTab(id)}
                      className={`w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-all ${
                        tab === id
                          ? "bg-gradient-to-r from-brand-500 to-brand-600 text-white shadow-md shadow-brand-500/20"
                          : "text-slate-600 hover:bg-brand-50 hover:text-brand-700"
                      }`}
                    >
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="border-t border-slate-100 px-3 py-3">
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Навигация</p>
                <div className="flex flex-col gap-1">
                  <a href="/?account=1" className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-brand-50 hover:text-brand-700">
                    Личный кабинет
                  </a>
                  <a href="/update/" className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-brand-50 hover:text-brand-700">
                    Обновления
                  </a>
                  <button
                    type="button"
                    onClick={redirectToTg}
                    className="rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-600 transition-colors hover:bg-brand-50 hover:text-brand-700"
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
          <p className="mb-2 text-xs font-medium text-slate-400 lg:hidden">{currentLabel}</p>
          <div className="animate-fade-in">{renderContent()}</div>
        </section>
      </div>

      {/* Mobile bottom nav bar */}
      <nav className="sticky bottom-0 z-20 flex border-t border-white/20 bg-white/80 backdrop-blur-xl lg:hidden">
        {TABS.slice(0, 5).map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => selectTab(id)}
            className={`flex-1 px-1 py-2 text-center text-[10px] font-medium leading-tight transition-all ${
              tab === id
                ? "border-t-2 border-brand-500 text-brand-600"
                : "text-slate-400"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>
    </main>
  );
}
