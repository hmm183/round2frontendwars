import React, { useMemo } from 'react';
import { useAppStore, getSecurityOverlay } from '../../store';
import { cn, formatTime, average } from '../../lib/utils';
import { MetricCard } from '../ui/MetricCard';
import { ProgressBar } from '../ui/ProgressBar';
import { StatusBadge } from '../ui/StatusBadge';
import {
  Shield, AlertTriangle, Clock, CheckCircle2, Users,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, AreaChart, Area,
  Cell,
} from 'recharts';

// ──────────────────────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────────────────────

function waitColor(wait: number): 'red' | 'amber' | 'green' {
  if (wait > 20) return 'red';
  if (wait > 12) return 'amber';
  return 'green';
}

function waitTailwind(wait: number) {
  if (wait > 20) return { text: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/25', bar: 'bg-red-500' };
  if (wait > 12) return { text: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/25', bar: 'bg-amber-500' };
  return { text: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/25', bar: 'bg-emerald-500' };
}

// ──────────────────────────────────────────────────────────────
// Sub-components (memoised)
// ──────────────────────────────────────────────────────────────

interface WaitBin { range: string; count: number; fill: string }

const WaitDistributionChart = React.memo(function WaitDistributionChart({
  data,
}: { data: WaitBin[] }) {
  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <span className="panel-title">Wait Distribution</span>
      </div>
      <div className="p-3 h-44">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" vertical={false} />
            <XAxis dataKey="range" tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} />
            <Tooltip
              contentStyle={{ background: '#0d1526', border: '1px solid #1e3a5f', borderRadius: 6, fontSize: 11 }}
              cursor={{ fill: 'rgba(255,255,255,0.04)' }}
            />
            <Bar dataKey="count" radius={[3, 3, 0, 0]}>
              {data.map((entry, idx) => (
                <Cell key={idx} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

interface HourBucket { hour: string; count: number }

const ScreeningVolumeChart = React.memo(function ScreeningVolumeChart({
  data,
}: { data: HourBucket[] }) {
  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <span className="panel-title">Screening Volume by Hour</span>
      </div>
      <div className="p-3 h-44">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="secScreenGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" vertical={false} />
            <XAxis
              dataKey="hour"
              tick={{ fill: '#64748b', fontSize: 8 }}
              axisLine={false}
              tickLine={false}
              interval={3}
            />
            <YAxis tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} />
            <Tooltip
              contentStyle={{ background: '#0d1526', border: '1px solid #1e3a5f', borderRadius: 6, fontSize: 11 }}
              cursor={{ stroke: '#1e3a5f' }}
            />
            <Area
              type="monotone"
              dataKey="count"
              stroke="#0ea5e9"
              fill="url(#secScreenGrad)"
              strokeWidth={2}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

// ──────────────────────────────────────────────────────────────
// Main component
// ──────────────────────────────────────────────────────────────

export function SecurityOps() {
  const security = useAppStore(s => s.data.security);
  const passengers = useAppStore(s => s.data.passengers);
  const flights = useAppStore(s => s.data.flights);

  // ── Row 1: Metric cards ──────────────────────────────────────
  const stats = useMemo(() => {
    const total = security.length;
    const cleared = security.filter(s => s.result === 'Clear').length;
    const flagged = security.filter(s => s.result === 'Flagged').length;
    const secondary = security.filter(s => s.result === 'Secondary').length;
    const waits = security.map(s => Number(s.wait_minutes) || 0);
    const maxWait = Math.max(0, ...waits);
    return { total, cleared, flagged, secondary, maxWait };
  }, [security]);

  // ── Row 2: Checkpoint grid + overall avg wait ────────────────
  const checkpointStats = useMemo(() => {
    const cpMap: Record<string, {
      waits: number[];
      cleared: number;
      flagged: number;
      secondary: number;
    }> = {};

    security.forEach(s => {
      if (!cpMap[s.checkpoint]) cpMap[s.checkpoint] = { waits: [], cleared: 0, flagged: 0, secondary: 0 };
      cpMap[s.checkpoint].waits.push(Number(s.wait_minutes) || 0);
      if (s.result === 'Clear') cpMap[s.checkpoint].cleared++;
      else if (s.result === 'Flagged') cpMap[s.checkpoint].flagged++;
      else if (s.result === 'Secondary') cpMap[s.checkpoint].secondary++;
    });

    return Object.entries(cpMap).map(([checkpoint, d]) => {
      const baseAvg = average(d.waits);
      const overlay = getSecurityOverlay().get(checkpoint) ?? 0;
      const displayWait = Math.max(0, baseAvg + overlay);
      const maxWait = Math.max(0, ...d.waits);
      const utilization = Math.min(100, (displayWait / 30) * 100);
      const tw = waitTailwind(displayWait);
      return {
        checkpoint,
        count: d.waits.length,
        displayWait: Math.round(displayWait),
        maxWait: Math.round(maxWait),
        cleared: d.cleared,
        flagged: d.flagged,
        secondary: d.secondary,
        utilization: Math.round(utilization),
        tw,
      };
    }).sort((a, b) => (a?.checkpoint ?? '').localeCompare(b?.checkpoint ?? ''));
  }, [security]);

  const overallAvgWait = useMemo(() => {
    if (checkpointStats.length === 0) return 0;
    const sum = checkpointStats.reduce((acc, cp) => acc + cp.displayWait, 0);
    return Math.round(sum / checkpointStats.length);
  }, [checkpointStats]);

  const overallTw = waitTailwind(overallAvgWait);

  // ── Row 3: Wait distribution ──────────────────────────────────
  const waitDistribution: WaitBin[] = useMemo(() => {
    const bins: WaitBin[] = [
      { range: '0-5m', count: 0, fill: '#0ea5e9' },
      { range: '5-10m', count: 0, fill: '#0ea5e9' },
      { range: '10-15m', count: 0, fill: '#0ea5e9' },
      { range: '15-20m', count: 0, fill: '#f59e0b' },
      { range: '20-30m', count: 0, fill: '#ef4444' },
      { range: '>30m', count: 0, fill: '#ef4444' },
    ];
    security.forEach(s => {
      const w = Number(s.wait_minutes) || 0;
      if (w <= 5) bins[0].count++;
      else if (w <= 10) bins[1].count++;
      else if (w <= 15) bins[2].count++;
      else if (w <= 20) bins[3].count++;
      else if (w <= 30) bins[4].count++;
      else bins[5].count++;
    });
    return bins;
  }, [security]);

  // ── Row 3: Screening volume by hour ──────────────────────────
  const screeningVolume: HourBucket[] = useMemo(() => {
    const hours: Record<number, number> = {};
    security.forEach(s => {
      if (!s.screening_time) return;
      try {
        const h = new Date(s.screening_time).getHours();
        if (!isNaN(h)) hours[h] = (hours[h] || 0) + 1;
      } catch { /* skip */ }
    });
    return Array.from({ length: 24 }, (_, h) => ({
      hour: `${h}:00`,
      count: hours[h] || 0,
    }));
  }, [security]);

  // ── Row 4: Risk flags ─────────────────────────────────────────
  const riskFlags = useMemo(() => {
    const passengerMap = new Map(passengers.map(p => [p.passenger_id, p]));
    const flightMap = new Map(flights.map(f => [f.flight_id, f]));

    return security
      .filter(s => s.result === 'Flagged' || s.result === 'Secondary')
      .slice(0, 50)
      .map(s => {
        const passenger = passengerMap.get(s.passenger_id);
        const flight = passenger ? flightMap.get(passenger.flight_id) : undefined;
        return { screening: s, passenger, flight };
      });
  }, [security, passengers, flights]);

  const maxWaitColor = waitColor(stats.maxWait);

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4">

      {/* ── Row 1: Metric cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <MetricCard
          label="Total Screened"
          value={stats.total.toLocaleString()}
          icon={<Users size={16} />}
          accent="blue"
        />
        <MetricCard
          label="Cleared"
          value={stats.cleared.toLocaleString()}
          icon={<CheckCircle2 size={16} />}
          accent="green"
        />
        <MetricCard
          label="Flagged"
          value={stats.flagged.toLocaleString()}
          icon={<AlertTriangle size={16} />}
          accent="red"
        />
        <MetricCard
          label="Secondary"
          value={stats.secondary.toLocaleString()}
          icon={<Shield size={16} />}
          accent="amber"
        />
        <MetricCard
          label="Max Wait"
          value={`${stats.maxWait}m`}
          icon={<Clock size={16} />}
          accent={maxWaitColor === 'red' ? 'red' : maxWaitColor === 'amber' ? 'amber' : 'green'}
        />
      </div>

      {/* ── Row 2: Checkpoint grid (col-span-8) + Overall wait (col-span-4) ── */}
      <div className="grid grid-cols-12 gap-4">
        {/* Checkpoint status grid */}
        <div className="col-span-12 md:col-span-8">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Checkpoint Status
            </h3>
            <span className="text-xxs text-slate-600">{checkpointStats.length} checkpoints</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {checkpointStats.map(cp => (
              <div
                key={cp.checkpoint}
                className={cn(
                  'panel p-3 space-y-2 border',
                  cp.tw.border,
                )}
              >
                {/* Header */}
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-slate-100 leading-tight">{cp.checkpoint}</div>
                    <div className="text-xxs text-slate-500 mt-0.5">{cp.count} screened</div>
                  </div>
                  <div className={cn('px-2 py-0.5 rounded text-xs font-bold', cp.tw.bg, cp.tw.text)}>
                    {cp.displayWait}m
                  </div>
                </div>

                {/* Utilization bar */}
                <ProgressBar
                  value={cp.utilization}
                  color={cp.tw.bar}
                  label="Utilization"
                  showPercent
                  height="h-1.5"
                />

                {/* Breakdown badges */}
                <div className="flex items-center gap-2 flex-wrap text-xxs">
                  <span className="flex items-center gap-1 text-emerald-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                    {cp.cleared} cleared
                  </span>
                  {cp.flagged > 0 && (
                    <span className="flex items-center gap-1 text-red-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-400 inline-block" />
                      {cp.flagged} flagged
                    </span>
                  )}
                  {cp.secondary > 0 && (
                    <span className="flex items-center gap-1 text-amber-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block" />
                      {cp.secondary} secondary
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Overall avg wait display */}
        <div className="col-span-12 md:col-span-4 flex items-center justify-center">
          <div className={cn(
            'panel w-full flex flex-col items-center justify-center p-8 gap-3 border',
            overallTw.border,
          )}>
            <span className="text-xxs font-semibold text-slate-500 uppercase tracking-widest">
              Overall Avg Wait
            </span>
            <span className={cn('text-6xl font-bold tabular-nums leading-none', overallTw.text)}>
              {overallAvgWait}
            </span>
            <span className={cn('text-base font-medium', overallTw.text)}>minutes</span>
            <div className={cn(
              'mt-2 px-3 py-1 rounded text-xs font-semibold',
              overallTw.bg, overallTw.text,
            )}>
              {overallAvgWait > 20 ? 'HIGH LOAD' : overallAvgWait > 12 ? 'MODERATE' : 'NORMAL'}
            </div>
          </div>
        </div>
      </div>

      {/* ── Row 3: Charts ── */}
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 md:col-span-6">
          <WaitDistributionChart data={waitDistribution} />
        </div>
        <div className="col-span-12 md:col-span-6">
          <ScreeningVolumeChart data={screeningVolume} />
        </div>
      </div>

      {/* ── Row 4: Risk flags panel ── */}
      <div className="panel overflow-hidden">
        <div className="panel-header">
          <span className="panel-title flex items-center gap-2">
            <AlertTriangle size={12} className="text-red-400" />
            Risk Flags
          </span>
          <span className="badge-red">{stats.flagged + stats.secondary}</span>
        </div>

        {riskFlags.length === 0 ? (
          <div className="p-8 text-center text-emerald-400 text-sm">
            <CheckCircle2 size={24} className="mx-auto mb-2 opacity-60" />
            No risk flags detected
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border/50">
                  <th className="px-3 py-2 text-left text-xxs font-semibold text-slate-500 uppercase tracking-wider">Passenger</th>
                  <th className="px-3 py-2 text-left text-xxs font-semibold text-slate-500 uppercase tracking-wider">Checkpoint</th>
                  <th className="px-3 py-2 text-left text-xxs font-semibold text-slate-500 uppercase tracking-wider">Agent</th>
                  <th className="px-3 py-2 text-left text-xxs font-semibold text-slate-500 uppercase tracking-wider">Flight</th>
                  <th className="px-3 py-2 text-left text-xxs font-semibold text-slate-500 uppercase tracking-wider">Destination</th>
                  <th className="px-3 py-2 text-left text-xxs font-semibold text-slate-500 uppercase tracking-wider">Time</th>
                  <th className="px-3 py-2 text-left text-xxs font-semibold text-slate-500 uppercase tracking-wider">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30">
                {riskFlags.map(({ screening: s, passenger, flight }, index) => (
                  <tr
                    key={index}
                    className={cn(
                      'transition-colors hover:bg-surface-2',
                      s.result === 'Flagged'
                        ? 'border-l-2 border-l-red-500/60'
                        : 'border-l-2 border-l-amber-500/60',
                    )}
                  >
                    <td className="px-3 py-2">
                      <div className="font-medium text-slate-200">
                        {passenger?.name || s.passenger_id}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-slate-400">{s.checkpoint}</td>
                    <td className="px-3 py-2 text-slate-500 font-mono">{s.agent_id}</td>
                    <td className="px-3 py-2 text-slate-400">
                      {passenger?.flight_id ?? '—'}
                    </td>
                    <td className="px-3 py-2 text-slate-400">
                      {flight?.destination ?? '—'}
                    </td>
                    <td className="px-3 py-2 text-slate-500 font-mono whitespace-nowrap">
                      {formatTime(s.screening_time)}
                    </td>
                    <td className="px-3 py-2">
                      <StatusBadge status={s.result} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default SecurityOps;
