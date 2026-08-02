import { useState, useMemo, memo, useCallback } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import type { ColumnDef } from '@tanstack/react-table';
import { AlertTriangle, Wrench, CheckCircle2, Clock, ChevronDown, ChevronRight } from 'lucide-react';
import { useAppStore } from '../../store';
import { cn, formatDateTime } from '../../lib/utils';
import { MetricCard } from '../ui/MetricCard';
import { StatusBadge } from '../ui/StatusBadge';
import { VirtualTable } from '../ui/VirtualTable';
import type { MaintenanceLog, Priority, MaintenanceStatus, Flight } from '../../types';

// ─────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────

const PRIORITY_ORDER: Record<Priority, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };

const PRIORITY_COLORS: Record<string, string> = {
  Critical: '#ef4444',
  High:     '#f59e0b',
  Medium:   '#eab308',
  Low:      '#10b981',
};

const PRIORITY_FILTERS: (Priority | 'All')[] = ['All', 'Critical', 'High', 'Medium', 'Low'];
const STATUS_FILTERS: (MaintenanceStatus | 'All')[] = ['All', 'Open', 'In Progress', 'Resolved', 'Deferred'];

// ─────────────────────────────────────────────────────────────
// Helper: does aircraft have active flights?
// ─────────────────────────────────────────────────────────────

function hasOperationalImpact(aircraftId: string, flights: Flight[]): boolean {
  return flights.some(
    f =>
      (f.aircraft_type === aircraftId || f.flight_id === aircraftId) &&
      ['Scheduled', 'Boarding'].includes(f.status),
  );
}

// ─────────────────────────────────────────────────────────────
// Priority Breakdown BarChart
// ─────────────────────────────────────────────────────────────

interface PriorityBreakdownProps {
  data: { name: string; count: number; fill: string }[];
}

const PriorityBreakdownChart = memo(function PriorityBreakdownChart({ data }: PriorityBreakdownProps) {
  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <span className="panel-title">Priority Breakdown</span>
      </div>
      <div className="p-3 h-44">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
            <XAxis
              dataKey="name"
              tick={{ fill: '#94a3b8', fontSize: 9 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: '#64748b', fontSize: 9 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                background: '#0d1526',
                border: '1px solid #1e3a5f',
                borderRadius: 6,
                fontSize: 11,
              }}
            />
            <Bar dataKey="count" radius={[3, 3, 0, 0]}>
              {data.map((entry, i) => (
                <Cell key={`pbc-${i}`} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

// ─────────────────────────────────────────────────────────────
// Issue Type BarChart (horizontal)
// ─────────────────────────────────────────────────────────────

interface IssueTypeProps {
  data: { name: string; count: number }[];
}

const IssueTypeChart = memo(function IssueTypeChart({ data }: IssueTypeProps) {
  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <span className="panel-title">Issue Types</span>
      </div>
      <div className="p-3 h-44">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 0, right: 10, left: 0, bottom: 0 }}
          >
            <XAxis
              type="number"
              tick={{ fill: '#64748b', fontSize: 9 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={90}
              tick={{ fill: '#94a3b8', fontSize: 9 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                background: '#0d1526',
                border: '1px solid #1e3a5f',
                borderRadius: 6,
                fontSize: 11,
              }}
            />
            <Bar dataKey="count" fill="#3b82f6" radius={[0, 3, 3, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

// ─────────────────────────────────────────────────────────────
// Repair Timeline Chart
// ─────────────────────────────────────────────────────────────

interface RepairTimelineProps {
  data: { priority: string; avgHours: number; fill: string }[];
}

const RepairTimelineChart = memo(function RepairTimelineChart({ data }: RepairTimelineProps) {
  if (data.length === 0) return null;
  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <span className="panel-title">Avg Resolution Time by Priority (hours)</span>
      </div>
      <div className="p-3 h-44">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
            <XAxis
              dataKey="priority"
              tick={{ fill: '#94a3b8', fontSize: 9 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: '#64748b', fontSize: 9 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              formatter={(value: unknown) => {
                const numericValue = typeof value === 'number' ? value : Number(value) || 0;
                return [`${numericValue.toFixed(1)} hrs`, 'Avg Resolution'];
              }}
              contentStyle={{
                background: '#0d1526',
                border: '1px solid #1e3a5f',
                borderRadius: 6,
                fontSize: 11,
              }}
            />
            <Bar dataKey="avgHours" radius={[3, 3, 0, 0]}>
              {data.map((entry, i) => (
                <Cell key={`rtc-${i}`} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

// ─────────────────────────────────────────────────────────────
// Inline Maintenance Detail
// ─────────────────────────────────────────────────────────────

interface MaintenanceDetailProps {
  log: MaintenanceLog;
  flights: Flight[];
  onClose: () => void;
}

function MaintenanceDetail({ log, flights, onClose }: MaintenanceDetailProps) {
  const relatedFlights = flights.filter(
    f => f.aircraft_type === log.aircraft_id || f.flight_id === log.aircraft_id,
  );

  return (
    <div className="border-t border-border bg-surface-2 px-4 py-3 space-y-3">
      {/* Close row */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-300">Log Detail — {log.log_id}</span>
        <button
          onClick={onClose}
          className="text-xxs text-slate-500 hover:text-slate-300 transition-colors"
          aria-label="Close detail panel"
        >
          Close ✕
        </button>
      </div>

      {/* Record fields */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xxs">
        {[
          ['Aircraft ID',   log.aircraft_id],
          ['Issue Type',    log.issue_type],
          ['Priority',      log.priority],
          ['Status',        log.status],
          ['Technician',    log.technician_id],
          ['Reported',      formatDateTime(log.reported_time)],
          ['Resolved',      log.resolved_time ? formatDateTime(log.resolved_time) : 'Open'],
        ].map(([label, val]) => (
          <div key={label} className="bg-surface-3 rounded p-2">
            <div className="text-slate-600 uppercase tracking-wide mb-0.5">{label}</div>
            <div className="text-slate-200 font-medium">{val}</div>
          </div>
        ))}
      </div>

      {/* Related flights */}
      <div>
        <div className="text-xxs text-slate-500 uppercase tracking-wide mb-1">
          Flights matching aircraft {log.aircraft_id}
        </div>
        {relatedFlights.length === 0 ? (
          <p className="text-xxs text-slate-600">No matching flights found.</p>
        ) : (
          <div className="space-y-1">
            {relatedFlights.map((f, index) => (
              <div key={index} className="flex items-center gap-3 text-xxs bg-surface-3 rounded px-2 py-1.5">
                <span className="font-mono text-slate-400 w-20">{f.flight_id}</span>
                <span className="text-slate-300 flex-1">{f.origin} → {f.destination}</span>
                <StatusBadge status={f.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────

export default function MaintenanceControl() {
  const data = useAppStore(s => s.data);
  const [priorityFilter, setPriorityFilter] = useState<Priority | 'All'>('All');
  const [statusFilter, setStatusFilter]     = useState<MaintenanceStatus | 'All'>('All');
  const [selectedLogId, setSelectedLogId]   = useState<string | null>(null);

  // ── Metric counts ──────────────────────────────────────────
  const metrics = useMemo(() => {
    const openIssues = data.maintenance.filter(
      m => m.status === 'Open' || m.status === 'In Progress',
    ).length;
    const critical = data.maintenance.filter(
      m => m.priority === 'Critical' && m.status !== 'Resolved',
    ).length;
    const high = data.maintenance.filter(
      m => m.priority === 'High' && m.status !== 'Resolved',
    ).length;
    const resolved = data.maintenance.filter(m => m.status === 'Resolved').length;
    return { openIssues, critical, high, resolved };
  }, [data.maintenance]);

  // ── Priority breakdown ─────────────────────────────────────
  const priorityBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    data.maintenance.forEach(m => {
      map[m.priority] = (map[m.priority] || 0) + 1;
    });
    return (['Critical', 'High', 'Medium', 'Low'] as Priority[]).map(p => ({
      name: p,
      count: map[p] ?? 0,
      fill: PRIORITY_COLORS[p],
    }));
  }, [data.maintenance]);

  // ── Issue type breakdown (top 8) ──────────────────────────
  const issueTypeBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    data.maintenance.forEach(m => {
      map[m.issue_type] = (map[m.issue_type] || 0) + 1;
    });
    return Object.entries(map)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [data.maintenance]);

  // ── Repair timeline (resolved only) ───────────────────────
  const repairTimeline = useMemo(() => {
    const resolved = data.maintenance.filter(
      m => m.status === 'Resolved' && m.reported_time && m.resolved_time,
    );
    const byPriority: Record<string, number[]> = {};
    resolved.forEach(m => {
      const reported = new Date(m.reported_time).getTime();
      const resolvedTs = new Date(m.resolved_time).getTime();
      if (isNaN(reported) || isNaN(resolvedTs)) return;
      const hours = (resolvedTs - reported) / 3_600_000;
      if (!byPriority[m.priority]) byPriority[m.priority] = [];
      byPriority[m.priority].push(hours);
    });
    return (['Critical', 'High', 'Medium', 'Low'] as Priority[])
      .filter(p => (byPriority[p]?.length ?? 0) > 0)
      .map(p => {
        const vals = byPriority[p];
        const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
        return { priority: p, avgHours: parseFloat(avg.toFixed(2)), fill: PRIORITY_COLORS[p] };
      });
  }, [data.maintenance]);

  // ── Filtered table rows ────────────────────────────────────
  const filtered = useMemo(() => {
    // Deduplicate by log_id first — CSV may contain duplicate IDs
    const seen = new Set<string>();
    const unique = data.maintenance.filter(m => {
      if (seen.has(m.log_id)) return false;
      seen.add(m.log_id);
      return true;
    });
    let result = unique;
    if (priorityFilter !== 'All') result = result.filter(m => m.priority === priorityFilter);
    if (statusFilter  !== 'All') result = result.filter(m => m.status  === statusFilter);
    return [...result].sort(
      (a, b) => (PRIORITY_ORDER[a.priority] ?? 4) - (PRIORITY_ORDER[b.priority] ?? 4),
    );
  }, [data.maintenance, priorityFilter, statusFilter]);

  // ── VirtualTable columns ───────────────────────────────────
  const handleRowClick = useCallback(
    (row: MaintenanceLog) =>
      setSelectedLogId(prev => (prev === row.log_id ? null : row.log_id)),
    [],
  );

  const columns = useMemo((): ColumnDef<MaintenanceLog, unknown>[] => [
    {
      id: 'expand',
      header: '',
      size: 28,
      cell: ({ row }) => {
        const isOpen = selectedLogId === row.original.log_id;
        return isOpen ? (
          <ChevronDown size={12} className="text-slate-400" />
        ) : (
          <ChevronRight size={12} className="text-slate-600" />
        );
      },
    },
    {
      accessorKey: 'log_id',
      header: 'Log ID',
      size: 90,
      cell: info => (
        <span className="font-mono text-xxs text-slate-500">
          {info.getValue() as string}
        </span>
      ),
    },
    {
      accessorKey: 'aircraft_id',
      header: 'Aircraft ID',
      size: 90,
      cell: info => (
        <span className="text-xs font-semibold text-slate-200">
          {info.getValue() as string}
        </span>
      ),
    },
    {
      accessorKey: 'issue_type',
      header: 'Issue Type',
      size: 130,
      cell: info => (
        <span className="text-xs text-slate-300 truncate block max-w-[120px]">
          {info.getValue() as string}
        </span>
      ),
    },
    {
      accessorKey: 'priority',
      header: 'Priority',
      size: 90,
      cell: ({ row }) => {
        const m = row.original;
        const pulse =
          m.priority === 'Critical' &&
          (m.status === 'Open' || m.status === 'In Progress');
        return (
          <span className={cn(pulse && 'animate-pulse')}>
            <StatusBadge status={m.priority} />
          </span>
        );
      },
    },
    {
      accessorKey: 'status',
      header: 'Status',
      size: 100,
      cell: info => <StatusBadge status={info.getValue() as string} />,
    },
    {
      accessorKey: 'technician_id',
      header: 'Technician',
      size: 90,
      cell: info => (
        <span className="text-xxs text-slate-400">{info.getValue() as string}</span>
      ),
    },
    {
      accessorKey: 'reported_time',
      header: 'Reported',
      size: 110,
      cell: info => (
        <span className="text-xxs font-mono text-slate-500">
          {formatDateTime(info.getValue() as string)}
        </span>
      ),
    },
    {
      accessorKey: 'resolved_time',
      header: 'Resolved',
      size: 110,
      cell: info => {
        const val = info.getValue() as string;
        return (
          <span className="text-xxs font-mono text-slate-500">
            {val ? formatDateTime(val) : 'Open'}
          </span>
        );
      },
    },
    {
      id: 'operational_impact',
      header: 'Op Impact',
      size: 90,
      cell: ({ row }) => {
        const m = row.original;
        const impact = hasOperationalImpact(m.aircraft_id, data.flights);
        return impact ? (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xxs font-medium bg-amber-500/15 text-amber-400 border border-amber-500/30">
            ⚠ Impact
          </span>
        ) : null;
      },
    },
  ], [data.flights, selectedLogId]);

  // Selected log for detail panel
  const selectedLog = useMemo(
    () => (selectedLogId ? data.maintenance.find(m => m.log_id === selectedLogId) ?? null : null),
    [selectedLogId, data.maintenance],
  );

  // ── Render ─────────────────────────────────────────────────
  return (
    <div className="h-full overflow-y-auto p-4 space-y-4">

      {/* Row 1 — Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <MetricCard
          label="Open Issues"
          value={metrics.openIssues}
          subValue="Open + In Progress"
          icon={<Wrench size={14} />}
          accent="blue"
        />
        <MetricCard
          label="Critical"
          value={metrics.critical}
          subValue="Unresolved critical"
          icon={<AlertTriangle size={14} />}
          accent="red"
        />
        <MetricCard
          label="High Priority"
          value={metrics.high}
          subValue="Unresolved high"
          icon={<Clock size={14} />}
          accent="amber"
        />
        <MetricCard
          label="Resolved"
          value={metrics.resolved}
          subValue="All time"
          icon={<CheckCircle2 size={14} />}
          accent="green"
        />
      </div>

      {/* Row 2 — Charts */}
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 md:col-span-6">
          <PriorityBreakdownChart data={priorityBreakdown} />
        </div>
        <div className="col-span-12 md:col-span-6">
          <IssueTypeChart data={issueTypeBreakdown} />
        </div>
      </div>

      {/* Row 3 — Full-width VirtualTable */}
      <div className="panel overflow-hidden flex flex-col" style={{ minHeight: 380 }}>
        {/* Panel header with filters */}
        <div className="panel-header flex-shrink-0">
          <span className="panel-title">Maintenance Log</span>
          <span className="text-xxs text-slate-500">{filtered.length} records</span>
        </div>

        {/* Filter bar */}
        <div className="px-3 py-2 border-b border-border flex flex-wrap gap-1 flex-shrink-0">
          {PRIORITY_FILTERS.map(f => (
            <button
              key={f}
              onClick={() => setPriorityFilter(f)}
              className={cn(
                'px-2 py-0.5 rounded text-xxs font-medium whitespace-nowrap transition-colors',
                priorityFilter === f
                  ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                  : 'text-slate-500 border border-transparent hover:text-slate-300',
              )}
            >
              {f}
            </button>
          ))}
          <span className="text-slate-700 px-1 self-center">|</span>
          {STATUS_FILTERS.map(f => (
            <button
              key={f}
              onClick={() => setStatusFilter(f)}
              className={cn(
                'px-2 py-0.5 rounded text-xxs font-medium whitespace-nowrap transition-colors',
                statusFilter === f
                  ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                  : 'text-slate-500 border border-transparent hover:text-slate-300',
              )}
            >
              {f}
            </button>
          ))}
        </div>

        {/* VirtualTable with row highlight + inline detail */}
        <div className="flex-1 overflow-hidden">
          <VirtualTable<MaintenanceLog>
            data={filtered}
            columns={columns}
            onRowClick={handleRowClick}
            selectedId={selectedLogId ?? undefined}
            getRowId={row => row.log_id}
            estimatedRowSize={42}
            className="h-full"
            emptyMessage="No maintenance records match the current filters"
          />
        </div>

        {/* Inline detail accordion */}
        {selectedLog && (
          <MaintenanceDetail
            log={selectedLog}
            flights={data.flights}
            onClose={() => setSelectedLogId(null)}
          />
        )}
      </div>

      {/* Row 4 — Repair Timeline (only when resolved records exist) */}
      {repairTimeline.length > 0 && (
        <RepairTimelineChart data={repairTimeline} />
      )}
    </div>
  );
}
