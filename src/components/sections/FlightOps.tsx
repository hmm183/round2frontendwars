import { useState, useMemo, useCallback, useEffect } from 'react';
import { type ColumnDef, createColumnHelper } from '@tanstack/react-table';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore, getIndexMaps } from '../../store';
import { VirtualTable } from '../ui/VirtualTable';
import { DetailPanel } from '../ui/DetailPanel';
import { StatusBadge } from '../ui/StatusBadge';
import { formatTime, cn } from '../../lib/utils';
import {
  Search,
  Pin,
  PinOff,
  Plane,
  Users,
  Package,
  Shield,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import type { Flight, FlightStatus } from '../../types';

// ─── Constants ───────────────────────────────────────────────────────────────

const STATUS_FILTERS: (FlightStatus | 'All')[] = [
  'All', 'Scheduled', 'Boarding', 'Gate Closing', 'Departed', 'Cancelled', 'Delayed', 'Taxiing', 'Landed',
];

type SortKey = 'flight_id' | 'delay_minutes' | 'passengers_count' | 'status';

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'flight_id', label: 'Flight ID' },
  { key: 'delay_minutes', label: 'Delay ↓' },
  { key: 'passengers_count', label: 'Passengers ↓' },
  { key: 'status', label: 'Status' },
];

// ─── Delay badge helper ───────────────────────────────────────────────────────

function DelayCell({ delay }: { delay: number }) {
  const d = Number(delay) || 0;
  if (d > 30) return <span className="font-mono font-bold text-red-400">+{d}m</span>;
  if (d >= 1) return <span className="font-mono font-bold text-amber-400">+{d}m</span>;
  return <span className="font-mono text-emerald-400">+0m</span>;
}

// ─── Status badge colors per spec ────────────────────────────────────────────
// Scheduled: blue | Boarding: amber pulse | Gate Closing: amber | Taxiing: violet
// Departed: emerald | Landed: teal | Cancelled: red | Delayed: red

function FlightStatusBadge({ status }: { status: FlightStatus }) {
  const base = 'inline-flex items-center px-1.5 py-0.5 rounded text-xxs font-semibold';
  const map: Record<FlightStatus, string> = {
    Scheduled: 'bg-blue-500/15 text-blue-400 border border-blue-500/30',
    Boarding: 'bg-amber-500/15 text-amber-400 border border-amber-500/30 animate-pulse',
    'Gate Closing': 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
    Taxiing: 'bg-violet-500/15 text-violet-400 border border-violet-500/30',
    Departed: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
    Landed: 'bg-teal-500/15 text-teal-400 border border-teal-500/30',
    Cancelled: 'bg-red-500/15 text-red-400 border border-red-500/30',
    Delayed: 'bg-red-500/15 text-red-400 border border-red-500/30',
  };
  return <span className={cn(base, map[status] ?? 'bg-slate-500/15 text-slate-400')}>{status}</span>;
}

// ─── Column helper ────────────────────────────────────────────────────────────

const col = createColumnHelper<Flight>();

const columns: ColumnDef<Flight, unknown>[] = [
  col.accessor('flight_id', {
    header: 'Flight ID',
    size: 90,
    cell: info => (
      <span className="font-mono font-bold text-slate-200 text-xs" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
        {info.getValue<string>()}
      </span>
    ),
  }),
  col.accessor('airline', {
    header: 'Airline',
    size: 110,
    cell: info => <span className="text-xs text-slate-300 truncate">{info.getValue<string>()}</span>,
  }),
  col.display({
    id: 'route',
    header: 'Route',
    size: 120,
    cell: ({ row }) => (
      <span className="text-xs text-slate-300">
        {row.original.origin} <span className="text-slate-600">→</span> {row.original.destination}
      </span>
    ),
  }),
  col.accessor('aircraft_type', {
    header: 'Aircraft',
    size: 90,
    cell: info => <span className="text-xs text-slate-400">{info.getValue<string>()}</span>,
  }),
  col.accessor('status', {
    header: 'Status',
    size: 120,
    cell: info => <FlightStatusBadge status={info.getValue<FlightStatus>()} />,
  }),
  col.accessor('gate', {
    header: 'Gate',
    size: 60,
    cell: info => (
      <span className="font-mono text-xs text-slate-300" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
        {info.getValue<string>() || '—'}
      </span>
    ),
  }),
  col.accessor('scheduled_departure', {
    header: 'Sched Dep',
    size: 80,
    cell: info => (
      <span className="font-mono text-xs text-slate-300">{formatTime(info.getValue<string>())}</span>
    ),
  }),
  col.accessor('delay_minutes', {
    header: 'Delay',
    size: 70,
    cell: info => <DelayCell delay={info.getValue<number>()} />,
  }),
];

// ─── FlightDetailPanel ────────────────────────────────────────────────────────

function FlightDetailPanel({ flightId, onClose }: { flightId: string; onClose: () => void }) {
  const { data, pinnedFlightIds, pinFlight, unpinFlight } = useAppStore(useShallow(s => ({
    data: s.data,
    pinnedFlightIds: s.pinnedFlightIds,
    pinFlight: s.pinFlight,
    unpinFlight: s.unpinFlight,
  })));

  const flight = data.flights.find(f => f.flight_id === flightId);
  const isPinned = pinnedFlightIds.includes(flightId);

  if (!flight) return null;

  // Cross-dataset lookups via module-level ref (avoids re-render loop)
  const indexMaps = getIndexMaps();
  const passengers = indexMaps.flightPassengers.get(flightId) ?? [];
  const baggage = indexMaps.flightBaggage.get(flightId) ?? [];
  const gateEvents = indexMaps.flightGateEvents.get(flightId) ?? [];

  // Passengers
  const boardedCount = passengers.filter(p => p.boarding_time && p.boarding_time !== '').length;
  const checkedInCount = passengers.filter(p => p.check_in_time && p.check_in_time !== '').length;
  const specialAssistanceCount = passengers.filter(
    p => p.special_assistance && p.special_assistance !== 'None' && String(p.special_assistance) !== 'false'
  ).length;

  // Boarding group counts
  const boardingGroups = passengers.reduce<Record<string, number>>((acc, p) => {
    const grp = String(p.boarding_group ?? 'N/A');
    acc[grp] = (acc[grp] ?? 0) + 1;
    return acc;
  }, {});

  // Baggage
  const loadedBags = baggage.filter(b => b.status === 'Loaded').length;
  const baggageByStatus = baggage.reduce<Record<string, number>>((acc, b) => {
    acc[b.status] = (acc[b.status] ?? 0) + 1;
    return acc;
  }, {});

  // Security — collect from all passengers on this flight
  const securityRecords = passengers.flatMap(p =>
    indexMaps.passengerSecurity.get(p.passenger_id) ?? []
  );
  const clearedCount = securityRecords.filter(s => s.result === 'Clear').length;
  const flaggedCount = securityRecords.filter(s => s.result === 'Flagged').length;

  // Gate events — last 6
  const recentGateEvents = [...gateEvents]
    .sort((a, b) => new Date(b.event_time).getTime() - new Date(a.event_time).getTime())
    .slice(0, 6);

  const delayMins = Number(flight.delay_minutes) || 0;
  const delayColor = delayMins > 30 ? 'text-red-400' : delayMins >= 1 ? 'text-amber-400' : 'text-emerald-400';

  return (
    <div className="space-y-4">
      {/* Pin button */}
      <div className="flex justify-end">
        <button
          onClick={() => isPinned ? unpinFlight(flightId) : pinFlight(flightId)}
          className={cn(
            'flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors border',
            isPinned
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-400 hover:bg-amber-500/20'
              : 'bg-surface-2 border-border text-slate-400 hover:text-slate-200 hover:border-slate-500'
          )}
          aria-label={isPinned ? 'Unpin flight' : 'Pin flight'}
        >
          {isPinned ? <PinOff size={12} /> : <Pin size={12} />}
          {isPinned ? 'Unpin' : 'Pin Flight'}
        </button>
      </div>

      {/* Route header */}
      <div className="bg-surface-2 rounded-lg p-4 border border-border">
        <div className="flex items-center justify-between mb-3">
          <div className="text-center">
            <div className="text-2xl font-bold text-slate-100">{flight.origin}</div>
            <div className="text-xxs text-slate-500 mt-0.5">Origin</div>
          </div>
          <div className="flex-1 flex flex-col items-center gap-1.5 px-4">
            <div className="w-full h-px bg-border relative">
              <div
                className={cn(
                  'absolute top-1/2 left-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-6 rounded-full flex items-center justify-center',
                  flight.status === 'Departed' || flight.status === 'Landed'
                    ? 'bg-emerald-500/20 border border-emerald-500/40'
                    : 'bg-blue-500/20 border border-blue-500/40'
                )}
              >
                <Plane
                  size={11}
                  className={flight.status === 'Departed' || flight.status === 'Landed' ? 'text-emerald-400' : 'text-blue-400'}
                />
              </div>
            </div>
            <div className="text-xxs text-slate-500">
              Gate <span className="font-mono text-slate-300">{flight.gate || '—'}</span>
            </div>
            <div className="text-xxs text-slate-600">{flight.aircraft_type}</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-slate-100">{flight.destination}</div>
            <div className="text-xxs text-slate-500 mt-0.5">Destination</div>
          </div>
        </div>
        <div className="flex items-center justify-center gap-2">
          <FlightStatusBadge status={flight.status} />
          {delayMins > 0 && (
            <span className={cn('text-xs font-mono font-bold', delayColor)}>
              +{delayMins}m
            </span>
          )}
        </div>
      </div>

      {/* Times */}
      <div>
        <div className="text-xxs text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
          <Clock size={10} />
          Times
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-surface-2 rounded-lg p-3 border border-border space-y-1.5">
            <div className="text-xxs text-slate-500 uppercase tracking-wider">Departure</div>
            <div className="font-mono text-sm font-bold text-slate-100">{formatTime(flight.scheduled_departure)}</div>
            {flight.actual_departure && flight.actual_departure !== flight.scheduled_departure && (
              <div className={cn('font-mono text-xs', delayColor)}>
                → {formatTime(flight.actual_departure)}
                {delayMins !== 0 && (
                  <span className="ml-1 text-xxs">({delayMins > 0 ? '+' : ''}{delayMins}m)</span>
                )}
              </div>
            )}
          </div>
          <div className="bg-surface-2 rounded-lg p-3 border border-border space-y-1.5">
            <div className="text-xxs text-slate-500 uppercase tracking-wider">Arrival</div>
            <div className="font-mono text-sm font-bold text-slate-100">{formatTime(flight.scheduled_arrival)}</div>
            {flight.actual_arrival && flight.actual_arrival !== flight.scheduled_arrival && (
              <div className="font-mono text-xs text-cyan-400">
                → {formatTime(flight.actual_arrival)}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Passengers */}
      <div>
        <div className="text-xxs text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
          <Users size={10} />
          Passengers
        </div>
        <div className="bg-surface-2 rounded-lg p-3 border border-border space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Boarded</span>
            <span className="font-mono text-xs font-bold text-slate-100">{boardedCount}/{passengers.length}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Checked In</span>
            <span className="font-mono text-xs text-slate-300">{checkedInCount}</span>
          </div>
          {Object.keys(boardingGroups).length > 0 && (
            <div>
              <div className="text-xxs text-slate-600 mb-1">Boarding Groups</div>
              <div className="flex flex-wrap gap-1">
                {Object.entries(boardingGroups)
                  .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
                  .map(([grp, count], index) => (
                    <span key={index} className="px-1.5 py-0.5 bg-surface-3 rounded text-xxs text-slate-400 font-mono">
                      Grp {grp}: {count}
                    </span>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* Special assistance banner */}
        {specialAssistanceCount > 0 && (
          <div className="mt-2 flex items-center gap-2 bg-amber-500/5 border border-amber-500/20 rounded-lg p-2.5">
            <AlertTriangle size={13} className="text-amber-400 flex-shrink-0" />
            <span className="text-xs text-amber-400 font-medium">
              {specialAssistanceCount} passenger{specialAssistanceCount !== 1 ? 's' : ''} require special assistance
            </span>
          </div>
        )}
      </div>

      {/* Baggage */}
      <div>
        <div className="text-xxs text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
          <Package size={10} />
          Baggage
        </div>
        <div className="bg-surface-2 rounded-lg p-3 border border-border space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Loaded</span>
            <span className="font-mono text-xs font-bold text-slate-100">{loadedBags}/{baggage.length}</span>
          </div>
          {Object.keys(baggageByStatus).length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1 border-t border-border/50">
              {Object.entries(baggageByStatus).map(([status, count]) => (
                <span key={status} className="px-1.5 py-0.5 bg-surface-3 rounded text-xxs text-slate-400">
                  {status}: <span className="font-mono text-slate-300">{count}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Security */}
      <div>
        <div className="text-xxs text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
          <Shield size={10} />
          Security
        </div>
        <div className="bg-surface-2 rounded-lg p-3 border border-border space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Cleared</span>
            <span className="font-mono text-xs font-bold text-emerald-400">{clearedCount}/{securityRecords.length}</span>
          </div>
          {flaggedCount > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">Flagged</span>
              <span className="font-mono text-xs font-bold text-red-400">{flaggedCount}</span>
            </div>
          )}
        </div>
      </div>

      {/* Gate Events */}
      {recentGateEvents.length > 0 && (
        <div>
          <div className="text-xxs text-slate-500 uppercase tracking-wider mb-2">Gate Events</div>
          <div className="space-y-1">
            {recentGateEvents.map((evt, index) => (
              <div key={index} className="flex items-center gap-3 py-1.5 border-b border-border/40">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-400 flex-shrink-0" />
                <span className="text-xs text-slate-300 flex-1">{evt.event_type}</span>
                <span className="font-mono text-xxs text-slate-500">{formatTime(evt.event_time)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Passenger Roster */}
      {passengers.length > 0 && (
        <div>
          <div className="text-xxs text-slate-500 uppercase tracking-wider mb-2">
            Passenger Roster <span className="text-slate-600">(first 20 of {passengers.length})</span>
          </div>
          <div className="space-y-0.5">
            {passengers.slice(0, 20).map((p, index) => (
              <div key={index} className="flex items-center gap-2 py-1 border-b border-border/30">
                <span className="text-xs text-slate-300 flex-1 truncate">{p.name}</span>
                <span className="font-mono text-xxs text-slate-500">{p.seat}</span>
                <span className="text-xxs text-slate-600">Grp {p.boarding_group}</span>
                {p.boarding_time && p.boarding_time !== '' && (
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 flex-shrink-0" title="Boarded" />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main FlightOps component ─────────────────────────────────────────────────

export function FlightOps() {
  const { data, selectedFlightId, setSelectedFlight } = useAppStore(useShallow(s => ({
    data: s.data,
    selectedFlightId: s.selectedFlightId,
    setSelectedFlight: s.setSelectedFlight,
  })));

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<FlightStatus | 'All'>('All');
  const [sortBy, setSortBy] = useState<SortKey>('flight_id');

  // Escape key closes detail panel
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && selectedFlightId) {
        setSelectedFlight(null);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedFlightId, setSelectedFlight]);

  const filteredFlights = useMemo(() => {
    let result = data.flights;
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        f =>
          (f?.flight_id ?? '').toLowerCase().includes(q) ||
          (f?.airline ?? '').toLowerCase().includes(q) ||
          (f?.origin ?? '').toLowerCase().includes(q) ||
          (f?.destination ?? '').toLowerCase().includes(q) ||
          (f?.gate ?? '').toLowerCase().includes(q)
      );
    }
    if (statusFilter !== 'All') {
      result = result.filter(f => f?.status === statusFilter);
    }
    return [...result].sort((a, b) => {
      if (!a) return 1;
      if (!b) return -1;
      if (sortBy === 'delay_minutes') return (Number(b.delay_minutes) || 0) - (Number(a.delay_minutes) || 0);
      if (sortBy === 'passengers_count') return (Number(b.passengers_count) || 0) - (Number(a.passengers_count) || 0);
      if (sortBy === 'status') {
        const aStatus = String(a.status ?? '');
        const bStatus = String(b.status ?? '');
        return aStatus.localeCompare(bStatus);
      }
      const aFlightId = String(a.flight_id ?? '');
      const bFlightId = String(b.flight_id ?? '');
      return aFlightId.localeCompare(bFlightId);
    });
  }, [data.flights, search, statusFilter, sortBy]);

  const handleRowClick = useCallback(
    (flight: Flight) => {
      setSelectedFlight(selectedFlightId === flight.flight_id ? null : flight.flight_id);
    },
    [selectedFlightId, setSelectedFlight]
  );

  const selectedFlight = selectedFlightId ? data.flights.find(f => f.flight_id === selectedFlightId) : null;

  return (
    <div className="h-full flex overflow-hidden">
      {/* ── Left panel: list ── */}
      <div
        className={cn(
          'flex flex-col border-r border-border transition-all duration-300 overflow-hidden',
          selectedFlightId ? 'w-[60%]' : 'flex-1'
        )}
      >
        {/* Toolbar */}
        <div className="shrink-0 p-3 border-b border-border space-y-2 bg-surface">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-100 flex-1">Flight Operations</h2>
            <span className="text-xxs text-slate-500">{filteredFlights.length} flights</span>
          </div>

          {/* Search */}
          <div className="relative">
            <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
            <input
              type="search"
              placeholder="Search flight, airline, origin, destination, gate…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              aria-label="Search flights"
              className="w-full pl-8 pr-3 py-1.5 bg-surface-3 border border-border rounded text-xs text-slate-300 placeholder-slate-600 focus:border-blue-500/40 focus:outline-none transition-colors"
            />
          </div>

          {/* Status filter buttons */}
          <div className="flex gap-1 overflow-x-auto no-scrollbar">
            {STATUS_FILTERS.map(s => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={cn(
                  'px-2 py-0.5 rounded text-xxs font-medium whitespace-nowrap transition-colors flex-shrink-0 border',
                  statusFilter === s
                    ? 'bg-blue-500/20 text-blue-400 border-blue-500/30'
                    : 'text-slate-500 hover:text-slate-300 border-transparent hover:border-border'
                )}
              >
                {s}
              </button>
            ))}
          </div>

          {/* Sort selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-xxs text-slate-600">Sort:</span>
            {SORT_OPTIONS.map(opt => (
              <button
                key={opt.key}
                onClick={() => setSortBy(opt.key)}
                className={cn(
                  'px-1.5 py-0.5 rounded text-xxs transition-colors',
                  sortBy === opt.key
                    ? 'text-blue-400 bg-blue-500/10'
                    : 'text-slate-600 hover:text-slate-400'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* VirtualTable */}
        <VirtualTable<Flight>
          data={filteredFlights}
          columns={columns}
          onRowClick={handleRowClick}
          selectedId={selectedFlightId ?? undefined}
          getRowId={row => row.flight_id}
          estimatedRowSize={36}
          className="flex-1"
          emptyMessage="No flights match your filter"
        />
      </div>

      {/* ── Right panel: detail ── */}
      <DetailPanel
        isOpen={!!selectedFlightId}
        onClose={() => setSelectedFlight(null)}
        title={selectedFlight ? `${selectedFlight.flight_id} — ${selectedFlight.airline}` : ''}
        subtitle={
          selectedFlight
            ? `${selectedFlight.origin} → ${selectedFlight.destination} · ${selectedFlight.aircraft_type}`
            : undefined
        }
        width="lg"
      >
        {selectedFlightId && (
          <FlightDetailPanel
            flightId={selectedFlightId}
            onClose={() => setSelectedFlight(null)}
          />
        )}
      </DetailPanel>
    </div>
  );
}

export default FlightOps;
