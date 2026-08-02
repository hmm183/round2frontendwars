import React, { useState, useMemo, useRef } from 'react';
import { useAppStore, getIndexMaps } from '../../store';
import { formatTime, cn } from '../../lib/utils';
import { StatusBadge } from '../ui/StatusBadge';
import { MetricCard } from '../ui/MetricCard';
import { Search, Users, AlertTriangle, ChevronDown, ChevronUp, Luggage } from 'lucide-react';
import type { Passenger } from '../../types';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { useVirtualizer } from '@tanstack/react-virtual';

// ─────────────────────────────────────────────────────────────
// Memoised chart sub-components (Task 12.1)
// ─────────────────────────────────────────────────────────────

interface ChartData { label: string; count: number }

const CheckInTimelineChart = React.memo(function CheckInTimelineChart({
  data,
}: { data: ChartData[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 4, right: 4, left: -22, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fill: '#64748b', fontSize: 9 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} />
        <Tooltip
          contentStyle={{
            background: '#0d1526',
            border: '1px solid #1e3a5f',
            borderRadius: 6,
            fontSize: 11,
          }}
          labelFormatter={l => `Hour ${l}`}
        />
        <Bar dataKey="count" name="Check-ins" fill="#06b6d4" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
});

const BoardingGroupChart = React.memo(function BoardingGroupChart({
  data,
}: { data: ChartData[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 4, right: 4, left: -22, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fill: '#64748b', fontSize: 9 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} />
        <Tooltip
          contentStyle={{
            background: '#0d1526',
            border: '1px solid #1e3a5f',
            borderRadius: 6,
            fontSize: 11,
          }}
          labelFormatter={l => `Group ${l}`}
        />
        <Bar dataKey="count" name="Passengers" fill="#8b5cf6" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
});

// ─────────────────────────────────────────────────────────────
// Inline progress bar (no separate file needed)
// ─────────────────────────────────────────────────────────────

function InlineProgressBar({
  value,
  color = 'bg-blue-500',
}: { value: number; color?: string }) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div
      className="w-full h-1.5 bg-surface-3 rounded-full overflow-hidden"
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-1.5 ${color} rounded-full transition-all duration-500`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Security badge helper
// ─────────────────────────────────────────────────────────────

function SecurityResultBadge({ result }: { result: string | undefined }) {
  if (!result) return <span className="badge-gray">—</span>;
  if (result === 'Flagged') return <span className="badge-red">{result}</span>;
  if (result === 'Secondary') return <span className="badge-amber">{result}</span>;
  return <span className="badge-green">{result}</span>;
}

// ─────────────────────────────────────────────────────────────
// PassengerOps
// ─────────────────────────────────────────────────────────────

export default function PassengerOps() {
  const data = useAppStore(s => s.data);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // ── Task 12.1: Metric cards ──────────────────────────────
  const stats = useMemo(() => {
    const total = data.passengers.length;
    const checkedIn = data.passengers.filter(
      p => p.check_in_time && p.check_in_time !== '',
    ).length;
    const boarded = data.passengers.filter(
      p => p.boarding_time && p.boarding_time !== '',
    ).length;
    const specialAssistance = data.passengers.filter(
      p =>
        p.special_assistance &&
        p.special_assistance !== 'None' &&
        String(p.special_assistance) !== 'false',
    ).length;
    return { total, checkedIn, boarded, specialAssistance };
  }, [data.passengers]);

  // ── Task 12.1: Check-in timeline by hour ────────────────
  const checkInTimeline = useMemo<ChartData[]>(() => {
    const hours = new Array<number>(24).fill(0);
    data.passengers.forEach(p => {
      if (!p.check_in_time) return;
      try {
        const h = new Date(p.check_in_time).getHours();
        if (h >= 0 && h < 24) hours[h]++;
      } catch {
        /* skip */
      }
    });
    return hours
      .map((count, h) => ({ label: `${h}:00`, count }))
      .filter(d => d.count > 0);
  }, [data.passengers]);

  // ── Task 12.1: Boarding group distribution ───────────────
  const boardingGroupData = useMemo<ChartData[]>(() => {
    const groups: Record<string, number> = {};
    data.passengers.forEach(p => {
      const g = String(p.boarding_group ?? 'N/A');
      groups[g] = (groups[g] || 0) + 1;
    });
    return Object.entries(groups)
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => {
        const na = Number(a.label);
        const nb = Number(b.label);
        if (!isNaN(na) && !isNaN(nb)) return na - nb;
        return (a?.label ?? '').localeCompare(b?.label ?? '');
      });
  }, [data.passengers]);

  // ── Task 12.2: Special assistance passengers ─────────────
  const specialPax = useMemo(
    () =>
      data.passengers.filter(
        p =>
          p.special_assistance &&
          p.special_assistance !== 'None' &&
          String(p.special_assistance) !== 'false',
      ),
    [data.passengers],
  );

  // ── Task 12.2: Filtered passenger directory ──────────────
  const filtered = useMemo(() => {
    if (!search.trim()) return data.passengers;
    const q = search.toLowerCase();
    return data.passengers.filter(
      p =>
        p.name?.toLowerCase().includes(q) ||
        p.passenger_id?.toLowerCase().includes(q) ||
        p.flight_id?.toLowerCase().includes(q) ||
        p.seat?.toLowerCase().includes(q),
    );
  }, [data.passengers, search]);

  // ── Task 12.3: Boarding progress per active flight ───────
  const activeFlightBoarding = useMemo(() => {
    const activeFlights = data.flights.filter(
      f => f.status !== 'Departed' && f.status !== 'Cancelled',
    );
    return activeFlights
      .map(flight => {
        const paxOnFlight = getIndexMaps().flightPassengers.get(flight.flight_id) ?? [];
        const boardedCount = paxOnFlight.filter(
          p => p.boarding_time && p.boarding_time !== '',
        ).length;
        const total = Number(flight.passengers_count) || paxOnFlight.length || 1;
        const pct = Math.round((boardedCount / total) * 100);
        return { flight, boardedCount, total, pct };
      })
      .filter(x => x.total > 0);
  }, [data.flights, data.passengers]);

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4">
      {/* ── Row 1: Metric Cards ──────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <MetricCard
          label="Total Passengers"
          value={stats.total.toLocaleString()}
          accent="blue"
          icon={<Users size={14} />}
        />
        <MetricCard
          label="Checked In"
          value={stats.checkedIn.toLocaleString()}
          accent="cyan"
          icon={<Users size={14} />}
        />
        <MetricCard
          label="Boarded"
          value={stats.boarded.toLocaleString()}
          accent="green"
          icon={<Users size={14} />}
        />
        <MetricCard
          label="Special Assistance"
          value={stats.specialAssistance.toLocaleString()}
          accent="amber"
          icon={<AlertTriangle size={14} />}
        />
      </div>

      {/* ── Row 2: Charts ───────────────────────────────── */}
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 md:col-span-7 panel overflow-hidden">
          <div className="panel-header">
            <span className="panel-title">Check-in Timeline</span>
          </div>
          <div className="p-3 h-44">
            <CheckInTimelineChart data={checkInTimeline} />
          </div>
        </div>

        <div className="col-span-12 md:col-span-5 panel overflow-hidden">
          <div className="panel-header">
            <span className="panel-title">Boarding Group Distribution</span>
          </div>
          <div className="p-3 h-44">
            <BoardingGroupChart data={boardingGroupData} />
          </div>
        </div>
      </div>

      {/* ── Row 3: Special Assistance + Passenger Directory ─ */}
      <div className="grid grid-cols-12 gap-4">
        {/* Special Assistance Panel (Task 12.2) */}
        <div className="col-span-12 md:col-span-4 panel overflow-hidden flex flex-col">
          <div className="panel-header">
            <span className="panel-title flex items-center gap-2">
              <AlertTriangle size={12} className="text-amber-400" />
              Special Assistance
            </span>
            <span className="badge-amber">{specialPax.length}</span>
          </div>
          <div className="flex-1 overflow-y-auto no-scrollbar divide-y divide-border/40">
            {specialPax.length === 0 && (
              <p className="p-6 text-center text-slate-500 text-sm">None required</p>
            )}
            {specialPax.map((p, index) => (
              <div
                key={index}
                className="flex items-start gap-3 px-3 py-2.5 border-l-2 border-amber-500/60"
              >
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium text-slate-200 truncate">{p.name}</div>
                  <div className="text-xxs text-slate-500 mt-0.5">
                    {p.flight_id} · Seat {p.seat}
                  </div>
                  <div className="text-xxs text-amber-400 mt-0.5">
                    {String(p.special_assistance)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Passenger Directory + Inline Detail (Tasks 12.2 & 12.3) */}
        <div className="col-span-12 md:col-span-8 panel overflow-hidden flex flex-col">
          <div className="panel-header">
            <span className="panel-title">Passenger Directory</span>
            <span className="text-xxs text-slate-500">{filtered.length} results</span>
          </div>

          {/* Search */}
          <div className="p-3 border-b border-border flex-shrink-0">
            <div className="relative">
              <Search
                size={12}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
              />
              <input
                type="search"
                placeholder="Search by name, ID, flight, seat…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                aria-label="Search passengers"
                className="w-full pl-8 pr-3 py-1.5 bg-surface-3 border border-border rounded text-xs text-slate-300 placeholder-slate-600 focus:border-blue-500/40 focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Column headers */}
          <div className="flex-shrink-0 grid grid-cols-12 gap-1 px-3 py-2 border-b border-border/60 text-xxs font-semibold text-slate-500 uppercase tracking-wider">
            <span className="col-span-3">Name</span>
            <span className="col-span-2">Flight</span>
            <span className="col-span-1">Seat</span>
            <span className="col-span-1">Grp</span>
            <span className="col-span-2">Security</span>
            <span className="col-span-3">Assistance</span>
          </div>

          {/* Virtual or simple list */}
          {filtered.length > 100 ? (
            <VirtualPassengerList
              passengers={filtered}
              expandedId={expandedId}
              setExpandedId={setExpandedId}
              data={data}
            />
          ) : (
            <div className="flex-1 overflow-y-auto no-scrollbar">
              {filtered.length === 0 && (
                <div className="p-8 text-center text-slate-500 text-sm">
                  No passengers found
                </div>
              )}
              {filtered.map((p, index) => (
                <PassengerRow
                  key={index}
                  passenger={p}
                  isExpanded={expandedId === p.passenger_id}
                  onToggle={() =>
                    setExpandedId(expandedId === p.passenger_id ? null : p.passenger_id)
                  }
                  data={data}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Row 4: Boarding Progress ─────────────────────── */}
      {activeFlightBoarding.length > 0 && (
        <div className="panel overflow-hidden">
          <div className="panel-header">
            <span className="panel-title">Boarding Progress — Active Flights</span>
            <span className="badge-blue">{activeFlightBoarding.length}</span>
          </div>
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeFlightBoarding.map(({ flight, boardedCount, total, pct }, index) => (
              <div key={index} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200">
                    {flight.flight_id}
                    <span className="text-slate-500 ml-1">· Gate {flight.gate}</span>
                  </span>
                  <span className="text-slate-400 tabular-nums">
                    {boardedCount}/{total}{' '}
                    <span className="text-slate-500">({pct}%)</span>
                  </span>
                </div>
                <InlineProgressBar
                  value={pct}
                  color={
                    pct >= 80
                      ? 'bg-emerald-500'
                      : pct >= 40
                      ? 'bg-blue-500'
                      : 'bg-amber-500'
                  }
                />
                <div className="text-xxs text-slate-500">
                  <StatusBadge status={flight.status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Virtual list for large datasets (Task 12.2)
// ─────────────────────────────────────────────────────────────

function VirtualPassengerList({
  passengers,
  expandedId,
  setExpandedId,
  data,
}: {
  passengers: Passenger[];
  expandedId: string | null;
  setExpandedId: (id: string | null) => void;
  data: ReturnType<typeof useAppStore.getState>['data'];
}) {
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: passengers.length,
    getScrollElement: () => parentRef.current,
    estimateSize: (index) => {
      // expanded rows are taller
      return expandedId === passengers[index].passenger_id ? 160 : 48;
    },
    overscan: 8,
  });

  return (
    <div ref={parentRef} className="flex-1 overflow-y-auto no-scrollbar">
      <div style={{ height: `${virtualizer.getTotalSize()}px`, position: 'relative' }}>
        {virtualizer.getVirtualItems().map(vItem => {
          const p = passengers[vItem.index];
          return (
            <div
              key={vItem.index}
              data-index={vItem.index}
              ref={virtualizer.measureElement}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                transform: `translateY(${vItem.start}px)`,
              }}
            >
              <PassengerRow
                passenger={p}
                isExpanded={expandedId === p.passenger_id}
                onToggle={() =>
                  setExpandedId(expandedId === p.passenger_id ? null : p.passenger_id)
                }
                data={data}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Single passenger row + inline detail (Task 12.3)
// ─────────────────────────────────────────────────────────────

function PassengerRow({
  passenger: p,
  isExpanded,
  onToggle,
  data,
}: {
  passenger: Passenger;
  isExpanded: boolean;
  onToggle: () => void;
  data: ReturnType<typeof useAppStore.getState>['data'];
}) {
  const hasSpecial =
    p.special_assistance &&
    p.special_assistance !== 'None' &&
    String(p.special_assistance) !== 'false';

  // Security from index map (Task 12.2 – security badge)
  const securityRecords = getIndexMaps().passengerSecurity.get(p.passenger_id);
  const latestSecurity = securityRecords?.[0];

  // Inline detail data (Task 12.3)
  const flight = useMemo(
    () => data.flights.find(f => f.flight_id === p.flight_id),
    [data.flights, p.flight_id],
  );

  const baggageItems = useMemo(() => {
    const flightBags = getIndexMaps().flightBaggage.get(p.flight_id) ?? [];
    return flightBags.filter(b => b.passenger_id === p.passenger_id);
  }, [data.passengers, p.flight_id, p.passenger_id]);

  return (
    <div
      className={cn(
        'border-b border-border/50 transition-colors',
        isExpanded ? 'bg-blue-500/5' : 'hover:bg-surface-2',
      )}
    >
      {/* Main row */}
      <div
        className="grid grid-cols-12 gap-1 px-3 py-2.5 cursor-pointer items-center select-none"
        onClick={onToggle}
        role="button"
        tabIndex={0}
        aria-expanded={isExpanded}
        aria-label={`Passenger ${p.name}, click to ${isExpanded ? 'collapse' : 'expand'} details`}
        onKeyDown={e => e.key === 'Enter' || e.key === ' ' ? onToggle() : undefined}
      >
        {/* Name */}
        <div className="col-span-3 flex items-center gap-1 min-w-0">
          <span className="text-xs font-medium text-slate-200 truncate">{p.name}</span>
          {hasSpecial && (
            <AlertTriangle size={9} className="text-amber-400 flex-shrink-0" />
          )}
        </div>
        {/* Flight */}
        <span className="col-span-2 text-xxs text-slate-400 truncate">{p.flight_id}</span>
        {/* Seat */}
        <span className="col-span-1 text-xxs text-slate-400 font-mono">{p.seat}</span>
        {/* Boarding group */}
        <span className="col-span-1 text-xxs text-slate-400">{p.boarding_group}</span>
        {/* Security */}
        <div className="col-span-2">
          <SecurityResultBadge result={latestSecurity?.result} />
        </div>
        {/* Assistance */}
        <div className="col-span-2 text-xxs text-amber-400 truncate">
          {hasSpecial ? String(p.special_assistance) : '—'}
        </div>
        {/* Expand toggle */}
        <div className="col-span-1 flex justify-end text-slate-600">
          {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </div>
      </div>

      {/* Inline expanded detail (Task 12.3) */}
      {isExpanded && (
        <div className="px-3 pb-3 pt-1 animate-fade-in border-t border-border/30">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-xxs">
            {/* Times */}
            <div className="space-y-1">
              <div className="text-slate-500 uppercase tracking-wider font-semibold mb-1">
                Journey
              </div>
              <div>
                <span className="text-slate-500">Check-in: </span>
                <span className="text-slate-300 font-mono">{formatTime(p.check_in_time)}</span>
              </div>
              <div>
                <span className="text-slate-500">Boarded: </span>
                <span className="text-slate-300 font-mono">{formatTime(p.boarding_time)}</span>
              </div>
              {p.boarding_time && p.boarding_time !== '' ? (
                <span className="badge-green">Boarded</span>
              ) : p.check_in_time && p.check_in_time !== '' ? (
                <span className="badge-blue">Checked In</span>
              ) : (
                <span className="badge-gray">Not Checked In</span>
              )}
            </div>

            {/* Flight info */}
            <div className="space-y-1">
              <div className="text-slate-500 uppercase tracking-wider font-semibold mb-1">
                Flight
              </div>
              {flight ? (
                <>
                  <div>
                    <span className="text-slate-500">Gate: </span>
                    <span className="text-slate-300">{flight.gate}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Status: </span>
                    <StatusBadge status={flight.status} />
                  </div>
                  <div>
                    <span className="text-slate-500">Route: </span>
                    <span className="text-slate-300">
                      {flight.origin} → {flight.destination}
                    </span>
                  </div>
                </>
              ) : (
                <span className="text-slate-600">No flight data</span>
              )}
            </div>

            {/* Security */}
            <div className="space-y-1">
              <div className="text-slate-500 uppercase tracking-wider font-semibold mb-1">
                Security
              </div>
              {latestSecurity ? (
                <>
                  <div>
                    <span className="text-slate-500">Result: </span>
                    <SecurityResultBadge result={latestSecurity.result} />
                  </div>
                  <div>
                    <span className="text-slate-500">Wait: </span>
                    <span className="text-slate-300">{latestSecurity.wait_minutes}m</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Checkpoint: </span>
                    <span className="text-slate-300">{latestSecurity.checkpoint}</span>
                  </div>
                </>
              ) : (
                <span className="text-slate-600">No screening data</span>
              )}
            </div>
          </div>

          {/* Baggage */}
          <div className="mt-2 pt-2 border-t border-border/30">
            <div className="flex items-center gap-1.5 mb-1">
              <Luggage size={10} className="text-slate-500" />
              <span className="text-xxs text-slate-500 uppercase tracking-wider font-semibold">
                Baggage ({baggageItems.length})
              </span>
            </div>
            {baggageItems.length === 0 ? (
              <span className="text-xxs text-slate-600">No baggage records</span>
            ) : (
              <div className="flex flex-wrap gap-2">
                {baggageItems.map((bag, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-1.5 bg-surface-3 border border-border rounded px-2 py-1"
                  >
                    <span className="text-xxs font-mono text-slate-300">{bag.bag_id}</span>
                    <StatusBadge status={bag.status} />
                    <span className="text-xxs text-slate-500">{bag.weight_kg}kg</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
