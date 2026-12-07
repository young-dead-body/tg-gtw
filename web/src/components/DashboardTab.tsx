import { useEffect, useState } from "react";
import { getDashboard } from "../lib/api-calls";
import type { DashboardData } from "../lib/types";
import { Skeleton } from "./Skeleton";

const num = (value: number | undefined): number =>
  typeof value === "number" && Number.isFinite(value) ? value : 0;

type RingTone = "accent" | "success" | "warning";

const RING_TONE: Record<RingTone, string> = {
  accent: "text-accent",
  success: "text-success",
  warning: "text-warning",
};

interface SparkBarProps {
  value: number;
  max: number;
  tone: RingTone;
}

function SparkBar({ value, max, tone }: SparkBarProps) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 overflow-hidden rounded-[2px] bg-active">
        <div
          className={`h-full rounded-[2px] transition-all duration-150 ${RING_TONE[tone]}`}
          style={{ width: `${pct}%`, backgroundColor: "currentColor" }}
        />
      </div>
      <span className="w-8 text-right font-mono text-[10px] font-semibold text-muted tabular-nums">
        {Math.round(pct)}%
      </span>
    </div>
  );
}

interface RingChartProps {
  value: number;
  total: number;
  size?: number;
  stroke?: number;
  tone: RingTone;
  label: string;
  sublabel?: string;
}

function RingChart({ value, total, size = 76, stroke = 6, tone, label, sublabel }: RingChartProps) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const pct = total > 0 ? Math.min(value / total, 1) : 0;
  const dash = circ * pct;
  return (
    <div className="flex flex-col items-center gap-1">
      <svg width={size} height={size} aria-hidden="true" className={RING_TONE[tone]}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={stroke}
          className="text-active" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor"
          strokeWidth={stroke} strokeLinecap="butt"
          strokeDasharray={`${dash} ${circ - dash}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className="transition-all duration-150" />
        <text x={size / 2} y={size / 2 + 1} textAnchor="middle" className="fill-ink"
          fontSize={size > 60 ? 16 : 12} fontWeight="bold">{value}</text>
        <text x={size / 2} y={size / 2 + (size > 60 ? 15 : 11)} textAnchor="middle"
          className="fill-muted" fontSize={size > 60 ? 9 : 7}>из {total}</text>
      </svg>
      <span className="text-center font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-muted">{label}</span>
      {sublabel && <span className="text-[10px] text-muted">{sublabel}</span>}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Загрузка метрик">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="card flex flex-col items-center gap-2 p-4">
            <Skeleton className="h-16 w-16 rounded-full" />
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-2.5 w-12" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="card space-y-4 p-5">
          <Skeleton className="h-3 w-32" />
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-2.5 w-full" />
              <Skeleton className="h-2 w-full" />
            </div>
          ))}
        </div>
        <div className="card space-y-3 p-5 md:col-span-2">
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-2.5 w-48" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="card p-3 sm:p-4">
            <Skeleton className="h-6 w-10" />
            <Skeleton className="mt-2 h-6 w-14" />
            <Skeleton className="mt-2 h-2.5 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function DashboardTab() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    getDashboard()
      .then((d) => { if (!cancelled) { setData(d); setLoading(false); } })
      .catch(() => { if (!cancelled) { setError("Не удалось загрузить метрики"); setLoading(false); } });
    return () => { cancelled = true; };
  }, [attempt]);

  if (loading) return <DashboardSkeleton />;

  if (error || !data) {
    return (
      <div className="card p-6 text-center">
        <p role="alert" className="text-sm text-error">{error || "Нет данных"}</p>
        <button type="button" onClick={() => setAttempt((a) => a + 1)} className="btn-secondary mt-3">
          Повторить
        </button>
      </div>
    );
  }

  const total = num(data.users_count);
  const blocked = num(data.blocked_users_count);
  const active = num(data.users_count - data.blocked_users_count);
  const activePct = total > 0 ? Math.round((active / total) * 100) : 0;
  const todayLogins = num(data.logins_today);
  const totalLogins = num(data.logins_total);
  const pending = num(data.pending_requests_count);

  return (
    <div className="space-y-5">
      {/* Key metrics: ring charts */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <div className="card flex flex-col items-center">
          <RingChart value={active} total={total} tone="accent" label="Активных" sublabel="пользователей" />
        </div>
        <div className="card flex flex-col items-center">
          <RingChart value={blocked} total={total} tone="warning" label="Заблокировано" />
        </div>
        <div className="card flex flex-col items-center">
          <RingChart value={pending} total={pending + total} tone="accent" label="Заявок" sublabel="на рассмотрении" />
        </div>
        <div className="card flex flex-col items-center">
          <RingChart value={todayLogins} total={Math.max(todayLogins, totalLogins > 0 ? totalLogins : 1)} tone="success" label="Входов сегодня" />
        </div>
        <div className="card flex flex-col items-center sm:col-span-3 lg:col-span-1">
          <RingChart value={totalLogins} total={totalLogins > 0 ? totalLogins : 1} tone="success" label="Входов всего" />
        </div>
      </div>

      {/* Progress bars + activity summary */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="card space-y-4 p-5">
          <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Здоровье системы</h3>
          <div className="space-y-3">
            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-ink-2">Активные пользователи</span>
                <span className="font-mono font-semibold text-accent">{activePct}%</span>
              </div>
              <SparkBar value={active} max={total} tone="accent" />
            </div>
            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-ink-2">Заблокировано</span>
                <span className="font-mono font-semibold text-warning">{blocked}</span>
              </div>
              <SparkBar value={blocked} max={total || 1} tone="warning" />
            </div>
            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-ink-2">Конверсия логинов</span>
                <span className="font-mono font-semibold text-success">{todayLogins} сегодня</span>
              </div>
              <SparkBar value={todayLogins} max={Math.max(todayLogins, total)} tone="success" />
            </div>
          </div>
        </div>

        <div className="card space-y-3 p-5 md:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Активность за 7 дней</h3>
            <span className="badge badge-accent">сводка</span>
          </div>
          <p className="font-mono text-xs leading-relaxed text-ink-2">
            Детализация входов по дням пока недоступна: API отдаёт только суммарные
            метрики за сегодня и за всё время.
          </p>
          <p className="text-[10px] text-muted">Данные обновляются при открытии вкладки.</p>
        </div>
      </div>

      {/* Quick stats grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Всего пользователей", value: total },
          { label: "Активных", value: active },
          { label: "Заблокировано", value: blocked },
          { label: "Заявок в очереди", value: pending },
        ].map((s) => (
          <div key={s.label} className="card p-3 sm:p-4">
            <p className="mt-1 font-mono text-2xl font-extrabold text-ink">{s.value}</p>
            <p className="mt-1 font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-muted">{s.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
