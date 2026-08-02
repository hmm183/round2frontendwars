import React, { useMemo, useState } from 'react';
import { useAppStore, getIndexMaps } from '../../store';
import { cn, formatCurrency, sum, average } from '../../lib/utils';
import { TrendingUp, DollarSign, BarChart3, Users } from 'lucide-react';
import {
  ComposedChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Line,
} from 'recharts';
import type { BaggageStatus } from '../../types';

// ============================================================
// Time Range
// ============================================================

type TimeRange = 'all' | 'morning' | 'afternoon' | 'evening';

function inTimeRange(timeStr: string, range: TimeRange): boolean {
  if (range === 'all' || !timeStr) return true;
  try {
    const h = new Date(timeStr).getHours();
    if (isNaN(h)) return false;
    if (range === 'morning') return h >= 6 && h < 12;
    if (range === 'afternoon') return h >= 12 && h < 18;
    if (range === 'evening') return h >= 18 && h < 24;
  } catch { return false; }
  return true;
}

// ============================================================
// Shared tooltip style
// ============================================================

const tooltipStyle = {
  background: '#0d1526',
  border: '1px solid #1e3a5f',
  borderRadius: 6,
  fontSize: 11,
};

const PIE_COLORS = ['#10b981', '#0ea5e9', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4'];

const BAGGAGE_COLORS: Record<BaggageStatus, string> = {
  Loaded: '#10b981',
  Scanning: '#0ea5e9',
  Delayed: '#f59e0b',
  Lost: '#ef4444',
  Transferred: '#06b6d4',
  'In Transit': '#8b5cf6',
  Delivered: '#14b8a6',
};

// ============================================================
// Chart 1: Revenue Dual-Axis ComposedChart
// ============================================================

interface RevenueChartProps {
  retail: { transaction_time: string; amount: number | string }[];
  timeRange: TimeRange;
}

const RevenueHourlyChart = React.memo(function RevenueHourlyChart({ retail, timeRange }: RevenueChartProps) {
  const data = useMemo(() => {
    const hours: Record<number, { revenue: number; count: number }> = {};
    retail.forEach(t => {
      if (!inTimeRange(t.transaction_time, timeRange)) return;
      if (!t.transaction_time) return;
      try {
        const h = new Date(t.transaction_time).getHours();
        if (isNaN(h)) return;
        if (!hours[h]) hours[h] = { revenue: 0, count: 0 };
        hours[h].revenue += Number(t.amount) || 0;
        hours[h].count++;
      } catch { /* skip */ }
    });
    return Array.from({ length: 24 }, (_, h) => ({
      hour: `${h}:00`,
      revenue: Math.round(hours[h]?.revenue || 0),
      count: hours[h]?.count || 0,
    }));
  }, [retail, timeRange]);

  return (
    <div className="col-span-12 md:col-span-8 panel overflow-hidden">
      <div className="panel-header"><span className="panel-title">Revenue by Hour of Day</span></div>
      <div className="p-3 h-52">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 5, right: 40, left: -5, bottom: 0 }}>
            <defs>
              <linearGradient id="emeraldGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" vertical={false} />
            <XAxis dataKey="hour" tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} interval={3} />
            <YAxis yAxisId="left" tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} tickFormatter={v => `$${(v / 1000).toFixed(0)}k`} />
            <YAxis yAxisId="right" orientation="right" tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown, name: unknown) => {
              const valueText = typeof v === 'number' || typeof v === 'string'
                ? `${v}`
                : '0';
              const label = name === 'revenue' ? 'Revenue' : 'Transactions';
              return [name === 'revenue' ? `$${Number(v).toLocaleString()}` : valueText, label];
            }} />
            <Area yAxisId="left" type="monotone" dataKey="revenue" stroke="#10b981" fill="url(#emeraldGrad)" strokeWidth={2} />
            <Line yAxisId="right" type="monotone" dataKey="count" stroke="#0ea5e9" strokeWidth={1.5} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

// ============================================================
// Chart 2: Terminal Revenue PieChart
// ============================================================

interface TerminalPieProps {
  retail: { terminal: string; amount: number | string }[];
}

const TerminalRevenuePie = React.memo(function TerminalRevenuePie({ retail }: TerminalPieProps) {
  const data = useMemo(() => {
    const map: Record<string, number> = {};
    retail.forEach(t => {
      map[t.terminal] = (map[t.terminal] || 0) + (Number(t.amount) || 0);
    });
    return Object.entries(map).map(([terminal, revenue]) => ({ terminal, revenue: Math.round(revenue) }));
  }, [retail]);

  return (
    <div className="col-span-12 md:col-span-4 panel overflow-hidden">
      <div className="panel-header"><span className="panel-title">Revenue by Terminal</span></div>
      <div className="p-3 h-52 flex items-center justify-center">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              outerRadius={70}
              paddingAngle={3}
              dataKey="revenue"
              nameKey="terminal"
              label={({ terminal, percent }: { terminal?: string; percent?: number }) => {
                const labelText = terminal ?? 'Unknown';
                const pct = typeof percent === 'number' ? percent : 0;
                return `${labelText} ${((pct) * 100).toFixed(0)}%`;
              }}
              labelLine={false}
            >
              {data.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [`$${Number(v).toLocaleString()}`, 'Revenue']} />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

// ============================================================
// Chart 3: Store Type horizontal BarChart
// ============================================================

interface StoreTypeProps {
  retail: { store_type: string; amount: number | string }[];
}

const StoreTypeRevenueChart = React.memo(function StoreTypeRevenueChart({ retail }: StoreTypeProps) {
  const data = useMemo(() => {
    const map: Record<string, number> = {};
    retail.forEach(t => {
      map[t.store_type] = (map[t.store_type] || 0) + (Number(t.amount) || 0);
    });
    return Object.entries(map)
      .map(([type, revenue]) => ({ type, revenue: Math.round(revenue) }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [retail]);

  return (
    <div className="col-span-12 md:col-span-6 panel overflow-hidden">
      <div className="panel-header"><span className="panel-title">Revenue by Store Type</span></div>
      <div className="p-3 h-52">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 60, left: 0, bottom: 0 }}>
            <XAxis type="number" tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} tickFormatter={v => `$${(v / 1000).toFixed(0)}k`} />
            <YAxis type="category" dataKey="type" width={85} tick={{ fill: '#94a3b8', fontSize: 9 }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [`$${Number(v).toLocaleString()}`, 'Revenue']} />
            <Bar dataKey="revenue" fill="#8b5cf6" radius={[0, 3, 3, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

// ============================================================
// Chart 4: Airline On-Time ComposedChart
// ============================================================

interface AirlineChartProps {
  flights: { airline: string; delay_minutes: number | string }[];
}

const AirlineOnTimeChart = React.memo(function AirlineOnTimeChart({ flights }: AirlineChartProps) {
  const data = useMemo(() => {
    const map: Record<string, { delays: number[]; onTime: number }> = {};
    flights.forEach(f => {
      if (!map[f.airline]) map[f.airline] = { delays: [], onTime: 0 };
      const delay = Number(f.delay_minutes) || 0;
      map[f.airline].delays.push(delay);
      if (delay <= 15) map[f.airline].onTime++;
    });
    return Object.entries(map)
      .map(([airline, d]) => ({
        airline,
        onTimeRate: Math.round((d.onTime / d.delays.length) * 100),
        avgDelay: Math.round(average(d.delays)),
        flights: d.delays.length,
      }))
      .sort((a, b) => b.flights - a.flights)
      .slice(0, 10);
  }, [flights]);

  return (
    <div className="col-span-12 md:col-span-6 panel overflow-hidden">
      <div className="panel-header"><span className="panel-title">Airline On-Time Performance</span></div>
      <div className="p-3 h-52">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 5, right: 40, left: -20, bottom: 30 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" vertical={false} />
            <XAxis dataKey="airline" tick={{ fill: '#64748b', fontSize: 8, dy: 8 }} axisLine={false} tickLine={false} angle={-25} textAnchor="end" />
            <YAxis yAxisId="left" tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} domain={[0, 100]} tickFormatter={v => `${v}%`} />
            <YAxis yAxisId="right" orientation="right" tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown, name: unknown) => [name === 'onTimeRate' ? `${v}%` : `${v} min`, name === 'onTimeRate' ? 'On-Time %' : 'Avg Delay']} />
            <Bar yAxisId="left" dataKey="onTimeRate" fill="#10b981" radius={[3, 3, 0, 0]} name="onTimeRate" />
            <Line yAxisId="right" type="monotone" dataKey="avgDelay" stroke="#ef4444" strokeWidth={1.5} dot={{ r: 2, fill: '#ef4444' }} name="avgDelay" />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

// ============================================================
// Chart 5: Security Efficiency grouped BarChart
// ============================================================

interface SecurityChartProps {
  security: { checkpoint: string; wait_minutes: number | string; result: string }[];
}

const SecurityEfficiencyChart = React.memo(function SecurityEfficiencyChart({ security }: SecurityChartProps) {
  const data = useMemo(() => {
    const map: Record<string, { waits: number[]; flagged: number; total: number }> = {};
    security.forEach(s => {
      if (!map[s.checkpoint]) map[s.checkpoint] = { waits: [], flagged: 0, total: 0 };
      map[s.checkpoint].waits.push(Number(s.wait_minutes) || 0);
      map[s.checkpoint].total++;
      if (s.result === 'Flagged' || s.result === 'Secondary') map[s.checkpoint].flagged++;
    });
    return Object.entries(map).map(([checkpoint, d]) => ({
      checkpoint,
      avgWait: Math.round(average(d.waits)),
      flagRate: Math.round((d.flagged / d.total) * 100),
    }));
  }, [security]);

  return (
    <div className="col-span-12 md:col-span-6 panel overflow-hidden">
      <div className="panel-header"><span className="panel-title">Security Checkpoint Efficiency</span></div>
      <div className="p-3 h-52">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" vertical={false} />
            <XAxis dataKey="checkpoint" tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={tooltipStyle} />
            <Legend wrapperStyle={{ fontSize: 10, color: '#64748b' }} />
            <Bar dataKey="avgWait" fill="#0ea5e9" name="Avg Wait (min)" radius={[3, 3, 0, 0]} />
            <Bar dataKey="flagRate" fill="#ef4444" name="Flag Rate (%)" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

// ============================================================
// Chart 6: Baggage Outcome stacked BarChart
// ============================================================

interface BaggageChartProps {
  flights: { flight_id: string; airline: string }[];
  flightBaggage: Map<string, { status: BaggageStatus }[]>;
}

const ALL_BAGGAGE_STATUSES: BaggageStatus[] = ['Loaded', 'Scanning', 'Delayed', 'Lost', 'Transferred', 'In Transit', 'Delivered'];

const BaggageOutcomeChart = React.memo(function BaggageOutcomeChart({ flights, flightBaggage }: BaggageChartProps) {
  const data = useMemo(() => {
    // Count flights per airline, take top 8 by volume
    const airlineFlights: Record<string, string[]> = {};
    flights.forEach(f => {
      if (!airlineFlights[f.airline]) airlineFlights[f.airline] = [];
      airlineFlights[f.airline].push(f.flight_id);
    });
    const top8 = Object.entries(airlineFlights)
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 8);

    return top8.map(([airline, flightIds]) => {
      const counts: Record<string, number> = {};
      ALL_BAGGAGE_STATUSES.forEach(s => { counts[s] = 0; });
      flightIds.forEach(fid => {
        const bags = flightBaggage.get(fid) || [];
        bags.forEach(b => {
          if (counts[b.status] !== undefined) counts[b.status]++;
          else counts[b.status] = 1;
        });
      });
      return { airline, ...counts };
    });
  }, [flights, flightBaggage]);

  return (
    <div className="col-span-12 md:col-span-6 panel overflow-hidden">
      <div className="panel-header"><span className="panel-title">Baggage Outcomes by Airline</span></div>
      <div className="p-3 h-52">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 30 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" vertical={false} />
            <XAxis dataKey="airline" tick={{ fill: '#64748b', fontSize: 8, dy: 8 }} axisLine={false} tickLine={false} angle={-25} textAnchor="end" />
            <YAxis tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={tooltipStyle} />
            <Legend wrapperStyle={{ fontSize: 9, color: '#64748b' }} />
            {ALL_BAGGAGE_STATUSES.map(status => (
              <Bar key={status} dataKey={status} stackId="a" fill={BAGGAGE_COLORS[status]} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

// ============================================================
// Chart 7: Passenger Flow BarChart
// ============================================================

interface PassengerFlowProps {
  passengers: { check_in_time: string; boarding_time: string; passenger_id: string }[];
  passengerSecurity: Map<string, { result: string }[]>;
}

const PassengerFlowChart = React.memo(function PassengerFlowChart({ passengers, passengerSecurity }: PassengerFlowProps) {
  const data = useMemo(() => {
    const total = passengers.length;
    const checkedIn = passengers.filter(p => p.check_in_time && p.check_in_time.trim() !== '').length;
    const securityCleared = passengers.filter(p => {
      const screenings = passengerSecurity.get(p.passenger_id) || [];
      return screenings.some(s => s.result === 'Clear');
    }).length;
    const boarded = passengers.filter(p => p.boarding_time && p.boarding_time.trim() !== '').length;

    return [
      { stage: 'Total', count: total },
      { stage: 'Checked-In', count: checkedIn },
      { stage: 'Security Cleared', count: securityCleared },
      { stage: 'Boarded', count: boarded },
    ];
  }, [passengers, passengerSecurity]);

  return (
    <div className="col-span-12 panel overflow-hidden">
      <div className="panel-header"><span className="panel-title">Passenger Flow Funnel</span></div>
      <div className="p-3 h-44">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 5, right: 20, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" vertical={false} />
            <XAxis dataKey="stage" tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} tickFormatter={v => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [Number(v).toLocaleString(), 'Passengers']} />
            <Bar dataKey="count" fill="#0ea5e9" radius={[3, 3, 0, 0]} name="Passengers" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

// ============================================================
// Main Analytics Component
// ============================================================

export function Analytics() {
  const data = useAppStore(s => s.data);
  const [timeRange, setTimeRange] = useState<TimeRange>('all');

  const totalRevenue = useMemo(
    () => sum(data.retail.map(t => Number(t.amount) || 0)),
    [data.retail]
  );
  const transactionCount = data.retail.length;
  const avgTransaction = transactionCount > 0 ? totalRevenue / transactionCount : 0;
  const storeTypeCount = useMemo(
    () => new Set(data.retail.map(t => t.store_type)).size,
    [data.retail]
  );

  const TIME_RANGE_BUTTONS: { key: TimeRange; label: string }[] = [
    { key: 'all', label: 'All Day' },
    { key: 'morning', label: 'Morning 06-12' },
    { key: 'afternoon', label: 'Afternoon 12-18' },
    { key: 'evening', label: 'Evening 18-24' },
  ];

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4">
      {/* Row 1: Metric cards + TimeRangeSelector */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 flex-1">
          {[
            { label: 'Total Revenue', value: formatCurrency(totalRevenue), color: 'text-emerald-400', icon: <DollarSign size={14} /> },
            { label: 'Transactions', value: transactionCount.toLocaleString(), color: 'text-blue-400', icon: <BarChart3 size={14} /> },
            { label: 'Avg Transaction', value: `$${avgTransaction.toFixed(2)}`, color: 'text-cyan-400', icon: <TrendingUp size={14} /> },
            { label: 'Store Types', value: String(storeTypeCount), color: 'text-violet-400', icon: <Users size={14} /> },
          ].map(s => (
            <div key={s.label} className="panel p-3">
              <div className="flex items-center gap-2 mb-1">
                <span className={s.color}>{s.icon}</span>
                <span className="text-xxs text-slate-500 uppercase tracking-wider">{s.label}</span>
              </div>
              <div className={cn('text-lg font-bold', s.color)}>{s.value}</div>
            </div>
          ))}
        </div>

        {/* Time Range Selector */}
        <div className="flex gap-1 flex-shrink-0">
          {TIME_RANGE_BUTTONS.map(btn => (
            <button
              key={btn.key}
              onClick={() => setTimeRange(btn.key)}
              className={cn(
                'px-2 py-1.5 text-xxs font-medium rounded transition-colors',
                timeRange === btn.key
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
              )}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Row 2: Revenue ComposedChart + Terminal PieChart */}
      <div className="grid grid-cols-12 gap-4">
        <RevenueHourlyChart retail={data.retail} timeRange={timeRange} />
        <TerminalRevenuePie retail={data.retail} />
      </div>

      {/* Row 3: Store-type BarChart + Airline On-Time ComposedChart */}
      <div className="grid grid-cols-12 gap-4">
        <StoreTypeRevenueChart retail={data.retail} />
        <AirlineOnTimeChart flights={data.flights} />
      </div>

      {/* Row 4: Security grouped BarChart + Baggage stacked BarChart */}
      <div className="grid grid-cols-12 gap-4">
        <SecurityEfficiencyChart security={data.security} />
        <BaggageOutcomeChart
          flights={data.flights}
          flightBaggage={getIndexMaps().flightBaggage}
        />
      </div>

      {/* Row 5: Passenger Flow full width */}
      <div className="grid grid-cols-12 gap-4">
        <PassengerFlowChart
          passengers={data.passengers}
          passengerSecurity={getIndexMaps().passengerSecurity}
        />
      </div>
    </div>
  );
}

export default Analytics;
