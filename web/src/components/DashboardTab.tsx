import { useEffect, useState } from "react";
import { getDashboard } from "../lib/api-calls";
import type { DashboardData } from "../lib/types";

function formatNumber(n: number | string): string {
  if (typeof n === "string") return n;
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
}

export function DashboardTab() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getDashboard()
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch(() => {
        if (!cancelled) setError("Не удалось загрузить метрики");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return <p className="text-sm text-red-600">{error}</p>;
  }
  if (!data) {
    return <p className="text-sm text-slate-500">Загрузка...</p>;
  }

  const cards = [
    { label: "Пользователи", value: data.users_count },
    { label: "Заблокировано", value: data.blocked_users_count },
    { label: "Заявки на рассмотрении", value: data.pending_requests_count },
    { label: "Входов сегодня", value: data.logins_today },
    { label: "Входов всего", value: data.logins_total },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
      {cards.map((card, i) => (
        <div
          key={card.label}
          className="card p-4 sm:p-5"
          style={{ animationDelay: `${i * 50}ms` }}
        >
          <p className="bg-gradient-to-r from-brand-600 to-violet-600 bg-clip-text text-3xl font-extrabold text-transparent sm:text-4xl">
            {formatNumber(card.value)}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-400 sm:text-sm">{card.label}</p>
        </div>
      ))}
    </div>
  );
}
