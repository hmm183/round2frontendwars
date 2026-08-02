import { useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Plane, Clock, Wrench, Sparkles, CheckCircle2, DoorOpen, Users, AlertTriangle } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore, getIndexMaps } from '../../store';
import { cn, formatTime, formatDateTime } from '../../lib/utils';
import { StatusBadge } from '../ui/StatusBadge';
import type { GateStatus } from '../../types';

// ─────────────────────────────────────────────────────────────
// Status config
// ─────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<
  GateStatus['status'],
  { border: string; bg: string; dot: string; label: string }
> = {
  Boarding: {
    border: 'border-amber-500 animate-pulse',
    bg: 'bg-amber-500/10',
    dot: 'bg-amber-400 animate-pulse',
    label: 'text-amber-400',
  },
  Occupied: {
    border: 'border-blue-500',
    bg: 'bg-blue-500/10',
    dot: 'bg-blue-400',
    label: 'text-blue-400',
  },
  Available: {
    border: 'border-emerald-500/20',
    bg: 'bg-emerald-500/5',
    dot: 'bg-emerald-400',
    label: 'text-emerald-500/70',
  },
  Cleaning: {
    border: 'border-cyan-500',
    bg: 'bg-cyan-500/10',
    dot: 'bg-cyan-400',
    label: 'text-cyan-400',
  },
  Maintenance: {
    border: 'border-red-500',
    bg: 'bg-red-500/10',
    dot: 'bg-red-400',
    label: 'text-red-400',
  },
};

const FILTER_OPTIONS = ['All', 'Boarding', 'Occupied', 'Available', 'Cleaning', 'Maintenance'] as const;
type FilterOption = (typeof FILTER_OPTIONS)[number];

// ─────────────────────────────────────────────────────────────
// Gate Card
// ─────────────────────────────────────────────────────────────

interface GateCardProps {
  gate: GateStatus;
  selected: boolean;
  hasConflict: boolean;
  onClick: () => void;
}

function GateCard({ gate, selected, hasConflict, onClick }: GateCardProps) {
  const cfg = STATUS_CONFIG[gate.status] ?? STATUS_CONFIG.Available;

  return (
    <button
      onClick={onClick}
      aria-label={`Gate ${gate.gate} — ${gate.status}`}
      aria-pressed={selected}
      className={cn(
        'relative border rounded-lg p-3 text-left w-full',
        'hover:-translate-y-0.5 hover:shadow-lg transition-all duration-150',
        cfg.border,
        cfg.bg,
        selected && 'ring-2 ring-white/30 ring-offset-1 ring-offset-black/50'
      )}
    >
      {/* Conflict badge */}
      {hasConflict && (
        <span
          className="absolute top-1.5 right-1.5 text-red-400 text-[10px] leading-none"
          title="Multiple active flights assigned"
        >
          ⚠
        </span>
      )}

      {/* Gate identifier */}
      <div className="font-mono text-base font-bold text-slate-100 leading-none mb-1">
        {gate.gate}
      </div>

      {/* Status label */}
      <div className={cn('flex items-center gap-1 mb-1', cfg.label)}>
        <span className={cn('w-1.5 h-1.5 rounded-full flex-shrink-0', cfg.dot)} />
        <span className="text-[10px] font-medium uppercase tracking-wider">
          {gate.status}
        </span>
      </div>

      {/* Flight info */}
      {gate.flight && (
        <div className="mt-1.5 pt-1.5 border-t border-white/10 space-y-0.5">
          <div className="text-[11px] font-bold text-slate-200 leading-none">
            {gate.flight.flight_id}
          </div>
          <div className="text-[10px] text-slate-500 truncate">
            → {gate.flight.destination}
          </div>
          <div className="text-[10px] font-mono text-slate-500">
            {formatTime(gate.flight.scheduled_departure)}
          </div>
        </div>
      )}
    </button>
  );
}

// ─────────────────────────────────────────────────────────────
// Summary Row
// ─────────────────────────────────────────────────────────────

interface SummaryRowProps {
  counts: Record<GateStatus['status'], number>;
}

function GateStatusSummaryRow({ counts }: SummaryRowProps) {
  const chips: Array<{
    status: GateStatus['status'];
    icon: React.ReactNode;
    color: string;
    bg: string;
  }> = [
    { status: 'Boarding', icon: <Plane size={10} />, color: 'text-amber-400', bg: 'bg-amber-500/10' },
    { status: 'Occupied', icon: <DoorOpen size={10} />, color: 'text-blue-400', bg: 'bg-blue-500/10' },
    { status: 'Available', icon: <CheckCircle2 size={10} />, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { status: 'Cleaning', icon: <Sparkles size={10} />, color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
    { status: 'Maintenance', icon: <Wrench size={10} />, color: 'text-red-400', bg: 'bg-red-500/10' },
  ];

  return (
    <div className="flex gap-2 flex-wrap">
      {chips.map(({ status, icon, color, bg }) => (
        <div
          key={status}
          className={cn(
            'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/5',
            bg
          )}
        >
          <span className={color}>{icon}</span>
          <span className={cn('text-sm font-bold tabular-nums', color)}>{counts[status]}</span>
          <span className="text-[10px] text-slate-500">{status}</span>
        </div>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Filter Bar
// ─────────────────────────────────────────────────────────────

interface FilterBarProps {
  active: FilterOption;
  onChange: (f: FilterOption) => void;
}

function GateFilterBar({ active, onChange }: FilterBarProps) {
  return (
    <div className="flex gap-1 overflow-x-auto no-scrollbar">
      {FILTER_OPTIONS.map(f => (
        <button
          key={f}
          onClick={() => onChange(f)}
          className={cn(
            'px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors flex-shrink-0 border',
            active === f
              ? 'bg-blue-500/20 text-blue-400 border-blue-500/30'
              : 'text-slate-500 border-transparent hover:text-slate-300 hover:border-white/10'
          )}
        >
          {f}
        </button>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Gate Detail Panel
// ─────────────────────────────────────────────────────────────

interface GateDetailPanelProps {
  gateId: string | null;
  onClose: () => void;
}

function GateDetailPanel({ gateId, onClose }: GateDetailPanelProps) {
  const { gateStatuses, data, setSelectedFlight, setActiveSection } = useAppStore(useShallow(s => ({
    gateStatuses: s.gateStatuses,
    data: s.data,
    setSelectedFlight: s.setSelectedFlight,
    setActiveSection: s.setActiveSection,
  })));

  const gateInfo = gateId ? gateStatuses.find(g => g.gate === gateId) ?? null : null;

  const gateEvents = useMemo(() => {
    if (!gateId) return [];
    return data.gateEvents
      .filter(e => e.gate === gateId)
      .slice(0, 8);
  }, [gateId, data.gateEvents]);

  // Turnaround countdown: most recent cleaning/maintenance event
  const turnaroundCountdown = useMemo(() => {
    if (!gateId) return null;
    const relevant = data.gateEvents
      .filter(e => e.gate === gateId && (e.event_type === 'Cleaning' || e.event_type === 'Maintenance'))
      .sort((a, b) => new Date(b.event_time).getTime() - new Date(a.event_time).getTime());
    if (!relevant.length) return null;
    const evt = relevant[0];
    const eventTime = new Date(evt.event_time);
    const now = new Date();
    const elapsedMin = Math.max(0, (now.getTime() - eventTime.getTime()) / 60000);
    const remaining = Math.max(0, (evt.duration_minutes ?? 0) - elapsedMin);
    return { type: evt.event_type, remaining: Math.round(remaining) };
  }, [gateId, data.gateEvents]);

  // Total passenger load: count passengers for all non-terminal active flights at this gate
  const totalPassengerLoad = useMemo(() => {
    if (!gateId) return 0;
    const activeFlights = getIndexMaps().gateActiveFlights.get(gateId) ?? [];
    return activeFlights.reduce((sum, f) => sum + (Number(f.passengers_count) || 0), 0);
  }, [gateId, data.flights]);

  const isOpen = gateId !== null;

  return (
    <Dialog.Root open={isOpen} onOpenChange={open => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40" />
        <Dialog.Content
          className="fixed right-0 top-0 h-full w-[420px] bg-[#0f1117] border-l border-white/10 shadow-2xl z-50 flex flex-col focus:outline-none"
          aria-label={gateInfo ? `Gate ${gateInfo.gate} details` : 'Gate details'}
        >
          <AnimatePresence>
            {isOpen && (
              <motion.div
                key={gateId ?? 'panel'}
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', damping: 30, stiffness: 300 }}
                className="flex flex-col h-full"
              >
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
                  <div>
                    <Dialog.Title className="text-sm font-semibold text-slate-100">
                      Gate {gateInfo?.gate ?? '—'}
                    </Dialog.Title>
                    {gateInfo && (
                      <Dialog.Description className="text-xs text-slate-500 mt-0.5">
                        {gateInfo.status}
                        {totalPassengerLoad > 0 && ` · ${totalPassengerLoad} pax`}
                      </Dialog.Description>
                    )}
                  </div>
                  <Dialog.Close asChild>
                    <button
                      className="p-1.5 rounded hover:bg-white/10 text-slate-400 hover:text-slate-200 transition-colors"
                      aria-label="Close gate detail panel"
                    >
                      <X size={16} />
                    </button>
                  </Dialog.Close>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {!gateInfo ? (
                    <p className="text-slate-500 text-sm">Gate not found.</p>
                  ) : (
                    <>
                      {/* Current flight */}
                      {gateInfo.flight ? (
                        <section>
                          <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500 mb-2">
                            Current Flight
                          </div>
                          <div className="bg-white/5 rounded-lg p-3 border border-white/10 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-100 text-sm font-mono">
                                {gateInfo.flight.flight_id}
                              </span>
                              <StatusBadge status={gateInfo.flight.status} />
                            </div>
                            <div className="text-xs text-slate-400">
                              {gateInfo.flight.airline}
                            </div>
                            <div className="text-xs text-slate-400">
                              {gateInfo.flight.origin} → {gateInfo.flight.destination}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                              <Clock size={11} />
                              <span>
                                Dep {formatTime(gateInfo.flight.scheduled_departure)}
                              </span>
                              {gateInfo.flight.delay_minutes > 0 && (
                                <span className="text-amber-400">
                                  +{gateInfo.flight.delay_minutes}m delay
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                              <Users size={11} />
                              <span>{gateInfo.flight.passengers_count} passengers</span>
                              <span className="text-slate-600">·</span>
                              <span>{gateInfo.flight.aircraft_type}</span>
                            </div>
                            {/* Go to Flight link */}
                            <button
                              onClick={() => {
                                setSelectedFlight(gateInfo.flight!.flight_id);
                                setActiveSection('flights');
                                onClose();
                              }}
                              className="mt-1 flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 transition-colors font-medium"
                            >
                              <Plane size={11} />
                              Go to Flight →
                            </button>
                          </div>
                        </section>
                      ) : (
                        <section>
                          <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500 mb-2">
                            Current Flight
                          </div>
                          <div className="bg-white/5 rounded-lg p-3 border border-white/10 text-center text-slate-600 text-xs">
                            No flight assigned
                          </div>
                        </section>
                      )}

                      {/* Turnaround countdown */}
                      {turnaroundCountdown && (
                        <section>
                          <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500 mb-2">
                            Turnaround Countdown
                          </div>
                          <div className={cn(
                            'rounded-lg p-3 border flex items-center gap-3',
                            turnaroundCountdown.type === 'Cleaning'
                              ? 'bg-cyan-500/10 border-cyan-500/30'
                              : 'bg-red-500/10 border-red-500/30'
                          )}>
                            {turnaroundCountdown.type === 'Cleaning' ? (
                              <Sparkles size={14} className="text-cyan-400 flex-shrink-0" />
                            ) : (
                              <Wrench size={14} className="text-red-400 flex-shrink-0" />
                            )}
                            <div>
                              <div className={cn(
                                'text-sm font-bold tabular-nums',
                                turnaroundCountdown.type === 'Cleaning' ? 'text-cyan-400' : 'text-red-400'
                              )}>
                                {turnaroundCountdown.remaining} min remaining
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {turnaroundCountdown.type} in progress
                              </div>
                            </div>
                          </div>
                        </section>
                      )}

                      {/* Passenger load */}
                      {totalPassengerLoad > 0 && (
                        <section>
                          <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500 mb-2">
                            Total Passenger Load
                          </div>
                          <div className="bg-white/5 rounded-lg p-3 border border-white/10 flex items-center gap-3">
                            <Users size={14} className="text-blue-400 flex-shrink-0" />
                            <span className="text-sm font-bold text-slate-100 tabular-nums">
                              {totalPassengerLoad}
                            </span>
                            <span className="text-xs text-slate-500">across active flights</span>
                          </div>
                        </section>
                      )}

                      {/* Gate event history */}
                      {gateEvents.length > 0 && (
                        <section>
                          <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500 mb-2">
                            Recent Gate Events
                          </div>
                          <div className="space-y-1.5">
                            {gateEvents.map((evt, index) => (
                              <div
                                key={index}
                                className="flex items-start gap-2 py-2 px-2 rounded-lg bg-white/5 border border-white/5"
                              >
                                <div className="w-1.5 h-1.5 rounded-full bg-blue-400 flex-shrink-0 mt-1" />
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs text-slate-200 font-medium">
                                      {evt.event_type}
                                    </span>
                                    <span className="text-[10px] font-mono text-slate-500 shrink-0">
                                      {formatTime(evt.event_time)}
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-slate-500 mt-0.5">
                                    {evt.duration_minutes != null ? `${evt.duration_minutes} min` : '—'}
                                    {' · '}Staff {evt.staff_id}
                                    {evt.event_time && (
                                      <span className="ml-1 text-slate-600">
                                        {formatDateTime(evt.event_time)}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </section>
                      )}

                      {!gateInfo.flight && gateEvents.length === 0 && !turnaroundCountdown && (
                        <p className="text-center text-slate-600 text-xs py-6">
                          No current activity at this gate
                        </p>
                      )}
                    </>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// ─────────────────────────────────────────────────────────────
// Main GateOps component
// ─────────────────────────────────────────────────────────────

export default function GateOps() {
  const { gateStatuses, data } = useAppStore(useShallow(s => ({
    gateStatuses: s.gateStatuses,
    data: s.data,
  })));

  const [selectedGate, setSelectedGate] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterOption>('All');

  // Conflict detection: gates with 2+ non-terminal active flights
  const conflictingGates = useMemo<Set<string>>(() => {
    return new Set(
      gateStatuses
        .filter(gs => {
          const activeFlights = getIndexMaps().gateActiveFlights.get(gs.gate);
          return (activeFlights?.length ?? 0) >= 2;
        })
        .map(gs => gs.gate)
    );
  }, [gateStatuses, data.flights]);

  // Status counts
  const counts = useMemo<Record<GateStatus['status'], number>>(
    () => ({
      Boarding: gateStatuses.filter(g => g.status === 'Boarding').length,
      Occupied: gateStatuses.filter(g => g.status === 'Occupied').length,
      Available: gateStatuses.filter(g => g.status === 'Available').length,
      Cleaning: gateStatuses.filter(g => g.status === 'Cleaning').length,
      Maintenance: gateStatuses.filter(g => g.status === 'Maintenance').length,
    }),
    [gateStatuses]
  );

  // Filtered gate list
  const filteredGates = useMemo(
    () =>
      filter === 'All'
        ? gateStatuses
        : gateStatuses.filter(g => g.status === filter),
    [gateStatuses, filter]
  );

  const conflictCount = conflictingGates.size;

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 border-b border-white/10 shrink-0 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-100">Gate Operations</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {gateStatuses.length} gates monitored
              {conflictCount > 0 && (
                <span className="ml-2 text-red-400 inline-flex items-center gap-1">
                  <AlertTriangle size={10} />
                  {conflictCount} conflict{conflictCount !== 1 ? 's' : ''}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Summary Row */}
        <GateStatusSummaryRow counts={counts} />

        {/* Filter Bar */}
        <GateFilterBar active={filter} onChange={setFilter} />
      </div>

      {/* Gate Grid */}
      <div className="flex-1 overflow-y-auto p-4 no-scrollbar">
        {filteredGates.length === 0 ? (
          <div className="text-center text-slate-500 text-sm py-12">
            No gates with status: <span className="text-slate-400">{filter}</span>
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-3">
            {filteredGates.map(gate => (
              <GateCard
                key={gate.gate}
                gate={gate}
                selected={selectedGate === gate.gate}
                hasConflict={conflictingGates.has(gate.gate)}
                onClick={() =>
                  setSelectedGate(prev => (prev === gate.gate ? null : gate.gate))
                }
              />
            ))}
          </div>
        )}
      </div>

      {/* Gate Detail Panel (slide-in via Dialog) */}
      <GateDetailPanel
        gateId={selectedGate}
        onClose={() => setSelectedGate(null)}
      />
    </div>
  );
}
