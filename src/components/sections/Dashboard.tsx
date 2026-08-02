// Dashboard.tsx — Tasks 9.1–9.6
// Full implementation: 8 metric cards, live flight feed, charts,
// security bars, maintenance list, staff chart, alerts panel,
// pinned flights, sim speed widget, health score red-flash.
import React, { useMemo, useRef, useState, useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore, getSecurityOverlay } from '../../store';
import { StatusBadge } from '../ui/StatusBadge';
import { cn, formatTime } from '../../lib/utils';
import {
  Plane, DoorOpen, Users, Shield, Wrench, UserCheck,
  Activity, Clock, AlertTriangle, Check, X, Pin
} from 'lucide-react';
import {
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar
} from 'recharts';

// ─── Inline CounterValue (Task 9.1) ────────────────────────────────────────
interface CounterValueProps {
  value: number;
  duration?: number;
  className?: string;
  format?: (n: number) => string;
}
function CounterValue({
  value,
  duration = 600,
  className = '',
  format = (n) => n.toLocaleString(),
}: CounterValueProps) {
  const [displayed, setDisplayed] = useState(value);
  const prevRef = useRef(value);
  const rafRef = useRef<number | null>(null);
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    const from = prevRef.current;
    const to = value;
    if (prefersReducedMotion || Math.abs(to - from) <= 1) {
      setDisplayed(to);
      prevRef.current = to;
      return;
    }
    const startTime = performance.now();
    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(from + (to - from) * eased);
      setDisplayed(current);
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        prevRef.current = to;
      }
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [value, duration, prefersReducedMotion]);

  return (
    <span
      className={`tabular-nums ${className}`}
      style={{ willChange: 'transform' }}
      aria-label={format(value)}
    >
      {format(displayed)}
    </span>
  );
}

// ─── Metric Card using CounterValue (Task 9.1) ────────────────────────────
interface SmallMetricCardProps {
  label: string;
  numericValue?: number;
  displayValue?: string;
  accent?: 'blue' | 'green' | 'amber' | 'red' | 'cyan' | 'violet';
  icon?: React.ReactNode;
  onClick?: () => void;
}
const accentMap = {
  blue:   { value: 'text-blue-400',    border: 'border-blue-500/20',    bg: 'bg-blue-500/5',    icon: 'text-blue-400'    },
  green:  { value: 'text-emerald-400', border: 'border-emerald-500/20', bg: 'bg-emerald-500/5', icon: 'text-emerald-400' },
  amber:  { value: 'text-amber-400',   border: 'border-amber-500/20',   bg: 'bg-amber-500/5',   icon: 'text-amber-400'   },
  red:    { value: 'text-red-400',     border: 'border-red-500/20',     bg: 'bg-red-500/5',     icon: 'text-red-400'     },
  cyan:   { value: 'text-cyan-400',    border: 'border-cyan-500/20',    bg: 'bg-cyan-500/5',    icon: 'text-cyan-400'    },
  violet: { value: 'text-violet-400',  border: 'border-violet-500/20',  bg: 'bg-violet-500/5',  icon: 'text-violet-400'  },
};
function SmallMetricCard({ label, numericValue, displayValue, accent = 'blue', icon, onClick }: SmallMetricCardProps) {
  const c = accentMap[accent];
  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={onClick ? (e) => { if (e.key === 'Enter') onClick(); } : undefined}
      className={cn(
        'panel p-3 flex flex-col gap-1.5 transition-all duration-200',
        c.border,
        onClick && 'cursor-pointer hover:bg-surface-2'
      )}
    >
      <div className="flex items-start justify-between gap-1">
        <span className="metric-label">{label}</span>
        {icon && (
          <span className={cn('flex-shrink-0 w-6 h-6 flex items-center justify-center rounded', c.bg, c.icon)}>
            {icon}
          </span>
        )}
      </div>
      <span className={cn('text-xl font-bold font-mono leading-none', c.value)}>
        {numericValue !== undefined
          ? <CounterValue value={numericValue} className={c.value} />
          : displayValue ?? '—'}
      </span>
    </div>
  );
}

// ─── PIE COLORS per FlightStatus ──────────────────────────────────────────
const STATUS_COLORS: Record<string, string> = {
  Scheduled:     '#0ea5e9',
  Boarding:      '#10b981',
  'Gate Closing':'#f59e0b',
  Departed:      '#64748b',
  Landed:        '#22d3ee',
  Cancelled:     '#ef4444',
  Delayed:       '#fbbf24',
  Taxiing:       '#a78bfa',
};
const PIE_FALLBACK = ['#0ea5e9','#10b981','#f59e0b','#ef4444','#8b5cf6','#64748b','#06b6d4','#f97316'];

// ─── Sub-panels (memoized) ────────────────────────────────────────────────

// Task 9.3: Delay Distribution BarChart
const DelayDistributionChart = React.memo(function DelayDistributionChart({
  data,
}: { data: { name: string; count: number }[] }) {
  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <span className="panel-title">Delay Distribution</span>
      </div>
      <div className="p-3 h-32">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" vertical={false} />
            <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} />
            <Tooltip
              contentStyle={{ background: '#0d1526', border: '1px solid #1e3a5f', borderRadius: 6, fontSize: 11 }}
              itemStyle={{ color: '#e2e8f0' }}
            />
            <Bar dataKey="count" fill="#0ea5e9" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

// Task 9.3: Flight Status Donut PieChart
const FlightStatusDonut = React.memo(function FlightStatusDonut({
  data,
}: { data: { name: string; value: number }[] }) {
  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <span className="panel-title">Flight Status</span>
      </div>
      <div className="p-3 h-36 flex items-center">
        <div className="w-28 h-28 flex-shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                cx="50%" cy="50%"
                innerRadius={28} outerRadius={48}
                paddingAngle={2}
                dataKey="value"
              >
                {data.map((entry, index) => (
                  <Cell
                    key={`cell-${entry.name}`}
                    fill={STATUS_COLORS[entry.name] ?? PIE_FALLBACK[index % PIE_FALLBACK.length]}
                  />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ background: '#0d1526', border: '1px solid #1e3a5f', borderRadius: 6, fontSize: 10 }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="flex-1 grid grid-cols-2 gap-1 pl-2">
          {data.slice(0, 6).map((item, i) => (
            <div key={item.name} className="flex items-center gap-1">
              <div
                className="w-2 h-2 rounded-sm flex-shrink-0"
                style={{ backgroundColor: STATUS_COLORS[item.name] ?? PIE_FALLBACK[i % PIE_FALLBACK.length] }}
              />
              <span className="text-xxs text-slate-400 truncate">{item.name}</span>
              <span className="text-xxs text-slate-300 ml-auto">{item.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});

// Task 9.4: Security Checkpoint Bars
const SecurityCheckpointBars = React.memo(function SecurityCheckpointBars({
  checkpoints,
  overlay,
}: {
  checkpoints: { checkpoint: string; avgWait: number }[];
  overlay: Map<string, number>;
}) {
  return (
    <div className="col-span-12 md:col-span-4 panel overflow-hidden">
      <div className="panel-header">
        <span className="panel-title flex items-center gap-2">
          <Shield size={12} className="text-blue-400" />
          Security Checkpoints
        </span>
      </div>
      <div className="p-3 space-y-3">
        {checkpoints.slice(0, 4).map((cp) => {
          const delta = overlay.get(cp.checkpoint) ?? 0;
          const display = Math.max(0, Math.round(cp.avgWait + delta));
          const color =
            display > 25 ? 'bg-red-500' :
            display > 15 ? 'bg-amber-500' : 'bg-emerald-500';
          const textColor =
            display > 25 ? 'text-red-400' :
            display > 15 ? 'text-amber-400' : 'text-emerald-400';
          return (
            <div key={cp.checkpoint} className="flex items-center gap-3">
              <span className="text-xxs text-slate-400 w-20 truncate flex-shrink-0">{cp.checkpoint}</span>
              <div className="flex-1 h-1.5 bg-surface-3 rounded-full overflow-hidden">
                <div
                  className={cn('h-full rounded-full transition-all duration-500', color)}
                  style={{ width: `${Math.min(100, (display / 40) * 100)}%` }}
                />
              </div>
              <span className={cn('text-xxs font-mono w-8 text-right flex-shrink-0', textColor)}>
                {display}m
              </span>
            </div>
          );
        })}
        {checkpoints.length === 0 && (
          <p className="text-xs text-slate-500 text-center py-2">No checkpoint data</p>
        )}
      </div>
    </div>
  );
});

// Task 9.4: Open Maintenance List
const OpenMaintenanceList = React.memo(function OpenMaintenanceList({
  items,
  onViewAll,
}: {
  items: { log_id: string; aircraft_id: string; issue_type: string; priority: string; status: string; duplicateCount?: number }[];
  onViewAll: () => void;
}) {
  return (
    <div className="col-span-12 md:col-span-4 panel overflow-hidden">
      <div className="panel-header">
        <span className="panel-title flex items-center gap-2">
          <Wrench size={12} className="text-amber-400" />
          Open Maintenance
        </span>
        <button onClick={onViewAll} className="text-xxs text-blue-400 hover:text-blue-300 transition-colors">
          View all →
        </button>
      </div>
      <div className="overflow-y-auto max-h-44 no-scrollbar">
        {items.length === 0 ? (
          <div className="p-4 text-center text-slate-500 text-xs">No open issues</div>
        ) : (
          items.map((m, index) => (
            <div
              key={m.log_id || index}
              className={cn(
                'flex items-center gap-2 py-2 px-3 border-b border-border/50 hover:bg-surface-2 transition-colors',
                m.priority === 'Critical' && m.status === 'Open' && 'border-l-2 border-l-red-500'
              )}
            >
              <div className="flex-1 min-w-0">
                <div className="text-xxs font-medium text-slate-200 truncate">
                  {m.issue_type}
                  {m.duplicateCount && m.duplicateCount > 1 && (
                    <span className="ml-1 text-xxs text-slate-500 font-normal">
                      ({m.duplicateCount})
                    </span>
                  )}
                </div>
                <div className="text-xxs text-slate-500 font-mono">{m.aircraft_id}</div>
              </div>
              <StatusBadge status={m.priority as 'Critical' | 'High' | 'Medium' | 'Low'} />
              <StatusBadge status={m.status as 'Open' | 'In Progress' | 'Resolved' | 'Deferred'} />
            </div>
          ))
        )}
      </div>
    </div>
  );
});

// Task 9.4: Staff By Area Chart (emerald bars, horizontal)
const StaffByAreaChart = React.memo(function StaffByAreaChart({
  data,
  onViewAll,
}: {
  data: { area: string; count: number }[];
  onViewAll: () => void;
}) {
  return (
    <div className="col-span-12 md:col-span-4 panel overflow-hidden">
      <div className="panel-header">
        <span className="panel-title flex items-center gap-2">
          <UserCheck size={12} className="text-emerald-400" />
          Staff by Area
        </span>
        <button onClick={onViewAll} className="text-xxs text-blue-400 hover:text-blue-300 transition-colors">
          View all →
        </button>
      </div>
      <div className="p-3 h-40">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 10, left: 0, bottom: 0 }}>
            <XAxis type="number" tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey="area" width={64} tick={{ fill: '#94a3b8', fontSize: 9 }} axisLine={false} tickLine={false} />
            <Tooltip
              contentStyle={{ background: '#0d1526', border: '1px solid #1e3a5f', borderRadius: 6, fontSize: 11 }}
              itemStyle={{ color: '#e2e8f0' }}
            />
            <Bar dataKey="count" fill="#10b981" radius={[0, 3, 3, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

// Task 9.5: Alerts Panel
interface AlertItem {
  id: string;
  type: 'critical' | 'warning' | 'info' | 'success';
  title: string;
  message: string;
  timestamp: Date;
  acknowledged: boolean;
}
const AlertsPanel = React.memo(function AlertsPanel({
  alerts,
  onAcknowledge,
  onDismiss,
}: {
  alerts: AlertItem[];
  onAcknowledge: (id: string) => void;
  onDismiss: (id: string) => void;
}) {
  const hasCriticalUnack = alerts.some(a => a.type === 'critical' && !a.acknowledged);

  function relativeTime(date: Date): string {
    const diffMs = Date.now() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const h = Math.floor(diffMin / 60);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h / 24)}d ago`;
  }

  const borderColor = (type: string) => {
    if (type === 'critical') return 'border-l-red-500';
    if (type === 'warning')  return 'border-l-amber-500';
    if (type === 'success')  return 'border-l-emerald-500';
    return 'border-l-blue-500';
  };

  return (
    <div className="col-span-12 lg:col-span-3 panel overflow-hidden flex flex-col">
      <div className="panel-header flex-shrink-0">
        <span className="panel-title flex items-center gap-2">
          {hasCriticalUnack && (
            <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
          )}
          <AlertTriangle size={12} className={hasCriticalUnack ? 'text-red-400' : 'text-slate-400'} />
          Alerts
        </span>
        <span className="text-xxs text-slate-500">{alerts.filter(a => !a.acknowledged).length} new</span>
      </div>
      <div className="overflow-y-auto max-h-72 no-scrollbar">
        {alerts.length === 0 ? (
          <div className="p-6 text-center text-slate-500 text-sm">No alerts</div>
        ) : (
          alerts.map((alert, index) => (
            <div
              key={index}
              className={cn(
                'px-3 py-2 border-b border-border/50 border-l-2',
                borderColor(alert.type),
                !alert.acknowledged && 'bg-surface-2'
              )}
            >
              <div className="flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <div className="text-xxs font-medium text-slate-200 leading-tight truncate">{alert.title}</div>
                  <div className="text-xxs text-slate-500 leading-tight mt-0.5 line-clamp-1">{alert.message}</div>
                  <div className="text-xxs text-slate-600 mt-0.5">{relativeTime(alert.timestamp)}</div>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {!alert.acknowledged && (
                    <button
                      onClick={() => onAcknowledge(alert.id)}
                      className="w-5 h-5 flex items-center justify-center rounded hover:bg-emerald-500/20 text-slate-500 hover:text-emerald-400 transition-colors"
                      aria-label="Acknowledge alert"
                    >
                      <Check size={10} />
                    </button>
                  )}
                  <button
                    onClick={() => onDismiss(alert.id)}
                    className="w-5 h-5 flex items-center justify-center rounded hover:bg-red-500/20 text-slate-500 hover:text-red-400 transition-colors"
                    aria-label="Dismiss alert"
                  >
                    <X size={10} />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
});

// Task 9.5: Pinned Flights Widget
interface PinnedFlight {
  flight_id: string;
  status: string;
  gate: string;
  destination: string;
}
const PinnedFlightsWidget = React.memo(function PinnedFlightsWidget({
  flights,
  onUnpin,
  onViewFlight,
}: {
  flights: PinnedFlight[];
  onUnpin: (id: string) => void;
  onViewFlight: (id: string) => void;
}) {
  return (
    <div className="col-span-12 lg:col-span-6 panel overflow-hidden">
      <div className="panel-header">
        <span className="panel-title flex items-center gap-2">
          <Pin size={12} className="text-blue-400" />
          Pinned Flights
        </span>
        <span className="text-xxs text-slate-500">{flights.length}/5</span>
      </div>
      <div className="overflow-y-auto max-h-36 no-scrollbar">
        {flights.length === 0 ? (
          <div className="p-4 text-center text-slate-500 text-xs">
            No pinned flights. Click 🔁 on a flight to pin it.
          </div>
        ) : (
          flights.map((f, index) => (
            <div key={index} className="flex items-center gap-3 px-3 py-2 border-b border-border/50 hover:bg-surface-2 transition-colors">
              <button
                onClick={() => onViewFlight(f.flight_id)}
                className="flex-1 flex items-center gap-3 min-w-0 text-left"
                aria-label={`View flight ${f.flight_id}`}
              >
                <span className="font-mono text-xs font-bold text-slate-100">{f.flight_id}</span>
                <StatusBadge status={f.status} />
                <span className="text-xxs text-slate-400 truncate">Gate {f.gate} → {f.destination}</span>
              </button>
              <button
                onClick={() => onUnpin(f.flight_id)}
                className="w-5 h-5 flex items-center justify-center rounded hover:bg-red-500/20 text-slate-500 hover:text-red-400 transition-colors flex-shrink-0"
                aria-label={`Unpin flight ${f.flight_id}`}
              >
                <X size={10} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
});

// Task 9.5: Sim Speed Widget
const SimSpeedWidget = React.memo(function SimSpeedWidget({
  isRunning,
  speed,
  onToggle,
  onSetSpeed,
}: {
  isRunning: boolean;
  speed: 1 | 2 | 5 | 10;
  onToggle: () => void;
  onSetSpeed: (s: 1 | 2 | 5 | 10) => void;
}) {
  const speeds: (1 | 2 | 5 | 10)[] = [1, 2, 5, 10];
  return (
    <div className="col-span-12 lg:col-span-6 panel overflow-hidden">
      <div className="panel-header">
        <span className="panel-title flex items-center gap-2">
          <Activity size={12} className="text-cyan-400" />
          Simulation Control
        </span>
        <div className="flex items-center gap-1.5">
          {isRunning ? (
            <span className="flex items-center gap-1 text-xxs text-emerald-400 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              SIMULATING
            </span>
          ) : (
            <span className="flex items-center gap-1 text-xxs text-slate-400 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
              PAUSED
            </span>
          )}
        </div>
      </div>
      <div className="p-4 flex items-center gap-4">
        <button
          onClick={onToggle}
          className={cn(
            'px-4 py-2 rounded text-xs font-semibold transition-all duration-200',
            isRunning
              ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30 hover:bg-amber-500/30'
              : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/30'
          )}
          aria-label={isRunning ? 'Pause simulation' : 'Resume simulation'}
        >
          {isRunning ? '⏸ Pause' : '▶ Resume'}
        </button>
        <div className="flex items-center gap-1">
          <span className="text-xxs text-slate-500 mr-1">Speed:</span>
          {speeds.map((s) => (
            <button
              key={s}
              onClick={() => onSetSpeed(s)}
              className={cn(
                'w-10 h-8 rounded text-xs font-bold transition-all duration-150',
                speed === s
                  ? 'bg-blue-500/30 text-blue-400 border border-blue-500/50'
                  : 'bg-surface-3 text-slate-400 border border-border hover:bg-surface-2 hover:text-slate-200'
              )}
              aria-label={`Set simulation speed to ${s}x`}
              aria-pressed={speed === s}
            >
              {s}×
            </button>
          ))}
        </div>
      </div>
    </div>
  );
});

// ─── Main Dashboard Component ─────────────────────────────────────────────
function Dashboard() {
  const {
    stats, data, alerts,
    setActiveSection, setSelectedFlight,
    acknowledgeAlert, dismissAlert,
    simulation, setSimulationSpeed, toggleSimulation,
    pinnedFlightIds, unpinFlight,
  } = useAppStore(useShallow((s) => ({
    stats: s.stats,
    data: s.data,
    alerts: s.alerts,
    setActiveSection: s.setActiveSection,
    setSelectedFlight: s.setSelectedFlight,
    acknowledgeAlert: s.acknowledgeAlert,
    dismissAlert: s.dismissAlert,
    simulation: s.simulation,
    setSimulationSpeed: s.setSimulationSpeed,
    toggleSimulation: s.toggleSimulation,
    pinnedFlightIds: s.pinnedFlightIds,
    unpinFlight: s.unpinFlight,
  })));

  const { flights, security, maintenance, staffShifts } = data;

  // ── Task 9.6: Health score red-flash ──────────────────────────────────
  const prevHealthRef = useRef(stats.healthScore);
  const [isFlashing, setIsFlashing] = useState(false);
  useEffect(() => {
    const prev = prevHealthRef.current;
    const curr = stats.healthScore;
    if (prev - curr >= 5) {
      setIsFlashing(true);
      const t = setTimeout(() => setIsFlashing(false), 600);
      return () => clearTimeout(t);
    }
    prevHealthRef.current = curr;
  }, [stats.healthScore]);

  // ── Derived data (memoized) ────────────────────────────────────────────

  // Task 9.2: Live flight feed — Boarding/Gate Closing/Taxiing/Scheduled, sorted by delay asc, top 12
  const activeFlights = useMemo(() =>
    flights
      .filter(f => ['Boarding', 'Gate Closing', 'Taxiing', 'Scheduled'].includes(f.status))
      .sort((a, b) => (Number(a.delay_minutes) || 0) - (Number(b.delay_minutes) || 0))
      .slice(0, 12),
    [flights]
  );

  // Task 9.3: Delay distribution bins
  const delayData = useMemo(() => {
    const bins = [
      { name: 'On Time', count: 0 },
      { name: '1-15m',   count: 0 },
      { name: '15-30m',  count: 0 },
      { name: '30-60m',  count: 0 },
      { name: '>60m',    count: 0 },
    ];
    flights.forEach(f => {
      const d = Number(f.delay_minutes) || 0;
      if (d <= 0)        bins[0].count++;
      else if (d <= 15)  bins[1].count++;
      else if (d <= 30)  bins[2].count++;
      else if (d <= 60)  bins[3].count++;
      else               bins[4].count++;
    });
    return bins;
  }, [flights]);

  // Task 9.3: Status pie
  const statusPieData = useMemo(() => {
    const counts: Record<string, number> = {};
    flights.forEach(f => { counts[f.status] = (counts[f.status] || 0) + 1; });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [flights]);

  // Task 9.4: Security checkpoint averages + overlay
  const checkpointData = useMemo(() => {
    const cpMap: Record<string, number[]> = {};
    security.forEach(s => {
      if (!cpMap[s.checkpoint]) cpMap[s.checkpoint] = [];
      cpMap[s.checkpoint].push(Number(s.wait_minutes) || 0);
    });
    return Object.entries(cpMap).map(([cp, waits]) => ({
      checkpoint: cp,
      avgWait: Math.round(waits.reduce((a, b) => a + b, 0) / waits.length),
    }));
  }, [security]);

  // Task 9.4: Open maintenance sorted Critical/High/Medium/Low, top 6
  const openMaintenance = useMemo(() => {
    const order: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };
    const statusOrder: Record<string, number> = { 'In Progress': 0, 'Open': 1, 'Resolved': 2, 'Deferred': 3 };
    
    // Group maintenance logs by log_id to merge duplicates
    const grouped = new Map<string, typeof maintenance[0][]>();
    
    maintenance
      .filter(m => m.status === 'Open' || m.status === 'In Progress')
      .forEach(m => {
        if (!grouped.has(m.log_id)) {
          grouped.set(m.log_id, []);
        }
        grouped.get(m.log_id)!.push(m);
      });
    
    // Merge duplicate entries
    const merged = Array.from(grouped.entries()).map(([currentLogId, entries]) => {
      if (entries.length === 1) {
        return {
          ...entries[0],
          duplicateCount: 1
        };
      }
      
      // Multiple entries with same log_id - merge them
      const uniqueIssueTypes = [...new Set(entries.map(e => e.issue_type))].filter(Boolean);
      const combinedIssueType = uniqueIssueTypes.length > 1 
        ? uniqueIssueTypes.join(', ')
        : entries[0].issue_type;
      
      // Get highest priority (most critical)
      const priorities = entries.map(e => e.priority);
      const highestPriority = priorities.reduce((highest, current) => {
        const orderMap: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };
        return (orderMap[current] ?? 4) < (orderMap[highest] ?? 4) ? current : highest;
      }, entries[0].priority);
      
      // Get most critical status
      const statuses = entries.map(e => e.status);
      const mostCriticalStatus = statuses.reduce((mostCritical, current) => {
        return (statusOrder[current] ?? 4) < (statusOrder[mostCritical] ?? 4) ? current : mostCritical;
      }, entries[0].status);
      
      // Use first entry as base (ensuring log_id is preserved)
      return {
        ...entries[0],
        log_id: currentLogId, // Ensure log_id is preserved
        issue_type: combinedIssueType,
        priority: highestPriority,
        status: mostCriticalStatus,
        duplicateCount: entries.length
      };
    });
    
    // Sort by priority and limit to top 6
    return merged
      .sort((a, b) => (order[a.priority] ?? 4) - (order[b.priority] ?? 4))
      .slice(0, 6);
  }, [maintenance]);

  // Task 9.4: Staff by area, top 6
  const staffByArea = useMemo(() => {
    const areaMap: Record<string, number> = {};
    staffShifts.forEach(s => { areaMap[s.area] = (areaMap[s.area] || 0) + 1; });
    return Object.entries(areaMap)
      .map(([area, count]) => ({ area, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [staffShifts]);

  // Task 9.5: Sorted alerts — unacknowledged first, then timestamp desc, top 8
  const sortedAlerts = useMemo(() =>
    [...alerts].sort((a, b) => {
      if (!a.acknowledged && b.acknowledged) return -1;
      if (a.acknowledged && !b.acknowledged) return 1;
      return b.timestamp.getTime() - a.timestamp.getTime();
    }).slice(0, 8),
    [alerts]
  );

  // Task 9.5: Pinned flights resolved
  const pinnedFlights = useMemo(() =>
    pinnedFlightIds
      .map(id => flights.find(f => f.flight_id === id))
      .filter((f): f is NonNullable<typeof f> => f !== undefined)
      .map(f => ({
        flight_id: f.flight_id,
        status: f.status,
        gate: f.gate,
        destination: f.destination,
      })),
    [pinnedFlightIds, flights]
  );

  // Gates string for metric card
  const gatesDisplay = `${stats.gatesOccupied}/${stats.gatesTotal}`;
  const secWaitColor: 'amber' | 'red' | 'green' =
    stats.securityLoad > 25 ? 'red' : stats.securityLoad > 15 ? 'amber' : 'green';

  return (
    <>
      {/* Task 9.6: Red-flash keyframe injected inline */}
      <style>{`
        @keyframes healthFlash {
          0%   { background-color: rgba(239,68,68,0); }
          20%  { background-color: rgba(239,68,68,0.18); }
          100% { background-color: rgba(239,68,68,0); }
        }
        .health-flash { animation: healthFlash 0.6s ease-out; }
      `}</style>

      <div
        className={cn('h-full overflow-y-auto p-4 space-y-4', isFlashing && 'health-flash')}
        aria-live="polite"
        aria-label="Airport Operations Dashboard"
      >
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h1 className="text-lg font-bold text-slate-100">Global Operations Dashboard</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Real-time airport overview — Tick #{simulation.tick}
            </p>
          </div>
          <div className={cn(
            'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border',
            stats.healthScore >= 80
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
              : stats.healthScore >= 60
              ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
              : 'bg-red-500/10 text-red-400 border-red-500/20'
          )}>
            <Activity size={12} />
            <span>Health: <CounterValue value={stats.healthScore} />/100</span>
          </div>
        </div>

        {/* Row 1: 8 Metric Cards — Task 9.1 */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          <SmallMetricCard
            label="Total Flights"
            numericValue={stats.totalFlights}
            icon={<Plane size={12} />}
            accent="blue"
            onClick={() => setActiveSection('flights')}
          />
          <SmallMetricCard
            label="Active Flights"
            numericValue={stats.activeFlights}
            icon={<Activity size={12} />}
            accent="green"
          />
          <SmallMetricCard
            label="Delayed"
            numericValue={stats.delayedFlights}
            icon={<Clock size={12} />}
            accent={stats.delayedFlights > 5 ? 'amber' : 'blue'}
          />
          <SmallMetricCard
            label="Cancelled"
            numericValue={stats.cancelledFlights}
            icon={<X size={12} />}
            accent={stats.cancelledFlights > 0 ? 'red' : 'blue'}
          />
          <SmallMetricCard
            label="Passengers"
            numericValue={stats.totalPassengers}
            icon={<Users size={12} />}
            accent="cyan"
            onClick={() => setActiveSection('passengers')}
          />
          <SmallMetricCard
            label="Gates"
            displayValue={gatesDisplay}
            icon={<DoorOpen size={12} />}
            accent="violet"
            onClick={() => setActiveSection('gates')}
          />
          <SmallMetricCard
            label="Sec. Wait"
            displayValue={`${stats.securityLoad}m`}
            icon={<Shield size={12} />}
            accent={secWaitColor}
            onClick={() => setActiveSection('security')}
          />
          <SmallMetricCard
            label="Staff on Duty"
            numericValue={stats.staffOnDuty}
            icon={<UserCheck size={12} />}
            accent="blue"
            onClick={() => setActiveSection('staff')}
          />
        </div>

        {/* Row 2: LiveFlightFeed | Charts | AlertsPanel */}
        <div className="grid grid-cols-12 gap-4">

          {/* Task 9.2: Live Flight Feed — col-span-5 */}
          <div className="col-span-12 lg:col-span-5 panel overflow-hidden">
            <div className="panel-header">
              <span className="panel-title flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                LIVE FLIGHTS
              </span>
              <button
                onClick={() => setActiveSection('flights')}
                className="text-xxs text-blue-400 hover:text-blue-300 transition-colors"
              >
                View all →
              </button>
            </div>
            <div className="overflow-y-auto max-h-72 no-scrollbar">
              {activeFlights.length === 0 ? (
                <div className="p-6 text-center text-slate-500 text-sm">No active flights</div>
              ) : (
                activeFlights.map((flight, index) => {
                  const delay = Number(flight.delay_minutes) || 0;
                  const delayClass = delay > 30 ? 'badge-red' : delay > 0 ? 'badge-amber' : 'badge-green';
                  const delayLabel = delay > 0 ? `+${delay}m` : 'On Time';
                  return (
                    <div
                      key={index}
                      className="flex items-center gap-2 py-2 px-3 border-b border-border/50 hover:bg-surface-2 transition-colors cursor-pointer"
                      onClick={() => { setSelectedFlight(flight.flight_id); setActiveSection('flights'); }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') { setSelectedFlight(flight.flight_id); setActiveSection('flights'); }
                      }}
                      aria-label={`Flight ${flight.flight_id} to ${flight.destination}`}
                    >
                      <span className="font-mono text-xs font-bold text-slate-100 w-16 flex-shrink-0">
                        {flight.flight_id}
                      </span>
                      <span className="text-xxs text-slate-400 flex-shrink-0 w-20 truncate">
                        {flight.airline}
                      </span>
                      <span className="text-xxs text-slate-300 flex-1 min-w-0 truncate">
                        {flight.origin}→{flight.destination}
                      </span>
                      <span className="text-xxs text-slate-500 flex-shrink-0 w-10 text-center">
                        {flight.gate || '—'}
                      </span>
                      <span className="text-xxs font-mono text-slate-400 flex-shrink-0 w-10 text-right">
                        {formatTime(flight.scheduled_departure)}
                      </span>
                      <span className={cn('text-xxs flex-shrink-0', delayClass)}>
                        {delayLabel}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Task 9.3: Charts — col-span-4 */}
          <div className="col-span-12 lg:col-span-4 flex flex-col gap-4">
            <DelayDistributionChart data={delayData} />
            <FlightStatusDonut data={statusPieData} />
          </div>

          {/* Task 9.5: Alerts Panel — col-span-3 */}
          <AlertsPanel
            alerts={sortedAlerts}
            onAcknowledge={acknowledgeAlert}
            onDismiss={dismissAlert}
          />
        </div>

        {/* Row 3: OpenMaintenanceList | SecurityBars | StaffChart — Task 9.4 */}
        <div className="grid grid-cols-12 gap-4">
          <OpenMaintenanceList
            items={openMaintenance}
            onViewAll={() => setActiveSection('maintenance')}
          />
          <SecurityCheckpointBars
            checkpoints={checkpointData}
            overlay={getSecurityOverlay()}
          />
          <StaffByAreaChart
            data={staffByArea}
            onViewAll={() => setActiveSection('staff')}
          />
        </div>

        {/* Row 4: PinnedFlightsWidget | SimSpeedWidget — Task 9.5 */}
        <div className="grid grid-cols-12 gap-4">
          <PinnedFlightsWidget
            flights={pinnedFlights}
            onUnpin={unpinFlight}
            onViewFlight={(id) => { setSelectedFlight(id); setActiveSection('flights'); }}
          />
          <SimSpeedWidget
            isRunning={simulation.isRunning}
            speed={simulation.speed}
            onToggle={toggleSimulation}
            onSetSpeed={setSimulationSpeed}
          />
        </div>
      </div>
    </>
  );
}

export default Dashboard;
