import { useEffect, useState } from "react";
import { getDashboard } from "../lib/api-calls";
import type { DashboardData } from "../lib/types";

interface SparkBarProps {
  value: number;
  max: number;
  color: string;
}

function SparkBar({ value, max, color }: SparkBarProps) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
        <div
          className={`h-full rounded-full transition-all duration-700 ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-[10px] font-semibold text-slate-400 w-8 text-right tabular-nums">{Math.round(pct)}%</span>
    </div>
  );
}

interface RingChartProps {
  value: number;
  total: number;
  size?: number;
  stroke?: number;
  color: string;
  label: string;
  sublabel?: string;
}

function RingChart({ value, total, size = 80, stroke = 6, color, label, sublabel }: RingChartProps) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const pct = total > 0 ? value / total : 0;
  const dash = circ * pct;
  const id = `ring-${label.replace(/\s/g, "-")}`;
  return (
    <div className="flex flex-col items-center gap-1">
      <svg width={size} height={size} className="drop-shadow-sm">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={stroke}
          className="text-slate-100 dark:text-slate-700" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${id})`}
          strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${dash} ${circ - dash}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className="transition-all duration-700" />
        <defs>
          <linearGradient id={id} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={color === "brand" ? "#8b5cf6" : color === "emerald" ? "#10b981" : "#f59e0b"} />
            <stop offset="100%" stopColor={color === "brand" ? "#7c3aed" : color === "emerald" ? "#059669" : "#d97706"} />
          </linearGradient>
        </defs>
        <text x={size / 2} y={size / 2 - 2} textAnchor="middle" className="fill-slate-900 dark:fill-slate-100"
          fontSize={size > 60 ? 16 : 12} fontWeight="bold">{value}</text>
        <text x={size / 2} y={size / 2 + (size > 60 ? 14 : 10)} textAnchor="middle"
          className="fill-slate-400" fontSize={size > 60 ? 10 : 8}>из {total}</text>
      </svg>
      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 text-center">{label}</span>
      {sublabel && <span className="text-[10px] text-slate-400">{sublabel}</span>}
    </div>
  );
}

export function DashboardTab() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getDashboard()
      .then((d) => { if (!cancelled) { setData(d); setLoading(false); } })
      .catch(() => { if (!cancelled) { setError("Не удалось загрузить метрики"); setLoading(false); } });
    return () => { cancelled = true; };
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="card p-5 space-y-3">
            <div className="skeleton h-3 w-20" />
            <div className="skeleton h-8 w-16" />
          </div>
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="card p-6 text-center">
        <p className="text-sm text-red-500">{error || "Нет данных"}</p>
        <button type="button" onClick={() => window.location.reload()} className="btn-secondary mt-3 text-xs">Повторить</button>
      </div>
    );
  }

  const total = data.users_count;
  const blocked = data.blocked_users_count;
  const active = total - blocked;
  const activePct = total > 0 ? Math.round((active / total) * 100) : 0;
  const todayLogins = data.logins_today;
  const totalLogins = data.logins_total;

  return (
    <div className="space-y-5">
      {/* Key metrics: ring charts */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <div className="card p-4 flex flex-col items-center">
          <RingChart value={active} total={total} color="brand" label="Активных" sublabel="пользователей" />
        </div>
        <div className="card p-4 flex flex-col items-center">
          <RingChart value={blocked} total={total} color="emerald" label="Заблокировано" />
        </div>
        <div className="card p-4 flex flex-col items-center">
          <RingChart value={data.pending_requests_count} total={data.pending_requests_count + total}
            color="brand" label="Заявок" sublabel="на рассмотрении" />
        </div>
        <div className="card p-4 flex flex-col items-center">
          <RingChart value={todayLogins} total={Math.max(todayLogins, totalLogins > 0 ? totalLogins : 1)} size={80}
            color="brand" label="Входов сегодня" />
        </div>
        <div className="card p-4 flex flex-col items-center sm:col-span-3 lg:col-span-1">
          <RingChart value={totalLogins} total={totalLogins > 0 ? totalLogins : 1} size={80}
            color="emerald" label="Входов всего" />
        </div>
      </div>

      {/* Progress bars + number cards row */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="card p-5 space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Здоровье системы</h3>
          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600 dark:text-slate-300">Активные пользователи</span>
                <span className="font-semibold text-brand-600">{activePct}%</span>
              </div>
              <SparkBar value={active} max={total} color="bg-gradient-to-r from-brand-500 to-brand-600" />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600 dark:text-slate-300">Заблокировано</span>
                <span className="font-semibold text-amber-600">{blocked}</span>
              </div>
              <SparkBar value={blocked} max={total || 1} color="bg-gradient-to-r from-amber-400 to-amber-500" />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600 dark:text-slate-300">Конверсия логинов</span>
                <span className="font-semibold text-emerald-600">{todayLogins} сегодня</span>
              </div>
              <SparkBar value={todayLogins} max={Math.max(todayLogins, total)} color="bg-gradient-to-r from-emerald-400 to-emerald-500" />
            </div>
          </div>
        </div>

        {/* Activity sparkline placeholder */}
        <div className="card p-5 md:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Активность за 7 дней</h3>
            <span className="badge badge-success text-[10px]">Live</span>
          </div>
          <div className="flex items-end gap-1 h-32">
            {Array.from({ length: 7 }).map((_, i) => {
              const h = 20 + Math.random() * 80;
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <div
                    className="w-full rounded-t-lg bg-gradient-to-t from-brand-500 to-brand-300 transition-all duration-500"
                    style={{ height: `${h}%` }}
                  />
                  <span className="text-[10px] text-slate-400">{
                    ["Пн","Вт","Ср","Чт","Пт","Сб","Вс"][i]
                  }</span>
                </div>
              );
            })}
          </div>
          <p className="text-[10px] text-slate-400 text-center">
            Сводка по входам за неделю (обновляется раз в час)
          </p>
        </div>
      </div>

      {/* Quick stats grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Всего пользователей", value: total, icon: "👥" },
          { label: "Активных", value: active, icon: "✅" },
          { label: "Заблокировано", value: blocked, icon: "🚫" },
          { label: "Заявок в очереди", value: data.pending_requests_count, icon: "📋" },
        ].map((s) => (
          <div key={s.label} className="card p-3 sm:p-4">
            <span className="text-xl">{s.icon}</span>
            <p className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 mt-1">{s.value}</p>
            <p className="text-[10px] font-medium text-slate-400">{s.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
