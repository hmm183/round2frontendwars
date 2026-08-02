import React, { useState, useMemo, useRef } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  type ColumnDef,
  type SortingState,
  flexRender,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
} from 'recharts';
import { ChevronUp, ChevronDown, Search, AlertTriangle, Luggage } from 'lucide-react';
import { useAppStore } from '../../store';
import { MetricCard } from '../ui/MetricCard';
import { StatusBadge } from '../ui/StatusBadge';
import { cn } from '../../lib/utils';
import type { Baggage, BaggageStatus } from '../../types';

// ── Constants ─────────────────────────────────────────────────────────────────

const STATUS_COLORS: Record<BaggageStatus, string> = {
  Loaded:       '#10b981',
  Scanning:     '#0ea5e9',
  Delayed:      '#f59e0b',
  Transferred:  '#06b6d4',
  Lost:         '#ef4444',
  'In Transit': '#8b5cf6',
  Delivered:    '#14b8a6',
};

const STATUS_LIST: (BaggageStatus | 'All')[] = [
  'All', 'Loaded', 'Scanning', 'Delayed', 'Transferred', 'Lost', 'In Transit', 'Delivered',
];

const TOOLTIP_STYLE = {
  background: '#0d1526',
  border: '1px solid #1e3a5f',
  borderRadius: 6,
  fontSize: 11,
};

// ── Status Donut (memoised) ───────────────────────────────────────────────────

interface DonutProps {
  data: { name: string; value: number }[];
}

const StatusDonut = React.memo(function StatusDonut({ data }: DonutProps) {
  const nonZero = data.filter(d => d.value > 0);
  return (
    <div className="panel overflow-hidden h-full flex flex-col">
      <div className="panel-header">
        <span className="panel-title">Status Distribution</span>
      </div>
      <div className="flex-1 p-4 flex items-center gap-4 min-h-0">
        <div className="w-36 h-36 flex-shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={nonZero}
                cx="50%"
                cy="50%"
                innerRadius={38}
                outerRadius={62}
                paddingAngle={2}
                dataKey="value"
              >
                {nonZero.map((entry, i) => (
                  <Cell
                    key={`cell-${i}`}
                    fill={STATUS_COLORS[entry.name as BaggageStatus] ?? '#64748b'}
                  />
                ))}
              </Pie>
              <Tooltip contentStyle={TOOLTIP_STYLE} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="flex-1 space-y-1.5 overflow-hidden">
          {nonZero.map(item => (
            <div key={item.name} className="flex items-center gap-1.5">
              <div
                className="w-2 h-2 rounded-sm flex-shrink-0"
                style={{ backgroundColor: STATUS_COLORS[item.name as BaggageStatus] ?? '#64748b' }}
              />
              <span className="text-xs text-slate-400 flex-1 truncate">{item.name}</span>
              <span className="text-xs font-bold text-slate-300 tabular-nums">{item.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});

// ── Carousel BarChart (memoised) ──────────────────────────────────────────────

interface CarouselProps {
  data: { carousel: string; count: number }[];
}

const CarouselChart = React.memo(function CarouselChart({ data }: CarouselProps) {
  return (
    <div className="panel overflow-hidden h-full flex flex-col">
      <div className="panel-header">
        <span className="panel-title">Carousel Load</span>
      </div>
      <div className="flex-1 p-3 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 4, right: 12, left: 0, bottom: 4 }}
          >
            <XAxis
              dataKey="carousel"
              tick={{ fill: '#94a3b8', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: '#64748b', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              width={28}
            />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              cursor={{ fill: 'rgba(14,165,233,0.08)' }}
            />
            <Bar dataKey="count" fill="#0ea5e9" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

// ── Baggage Manifest Table ────────────────────────────────────────────────────

interface ManifestTableProps {
  data: Baggage[];
  statusFilter: BaggageStatus | 'All';
  onStatusFilter: (s: BaggageStatus | 'All') => void;
  search: string;
  onSearch: (v: string) => void;
  riskCount: number;
}

function ManifestTable({
  data,
  statusFilter,
  onStatusFilter,
  search,
  onSearch,
  riskCount,
}: ManifestTableProps) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const parentRef = useRef<HTMLDivElement>(null);

  const columns = useMemo<ColumnDef<Baggage, unknown>[]>(() => [
    {
      id: 'bag_id',
      accessorKey: 'bag_id',
      header: 'Bag ID',
      size: 120,
      cell: ({ row }) => {
        const isRisk = row.original.status === 'Lost' || row.original.status === 'Delayed';
        return (
          <div className="flex items-center gap-1.5">
            {isRisk && (
              <AlertTriangle size={10} className="text-red-400 flex-shrink-0" aria-label="At risk" />
            )}
            <span className="font-mono text-xs text-slate-300">{row.original.bag_id}</span>
          </div>
        );
      },
    },
    {
      id: 'flight_id',
      accessorKey: 'flight_id',
      header: 'Flight ID',
      size: 90,
      cell: ({ getValue }) => (
        <span className="font-mono text-xs text-slate-400">{String(getValue())}</span>
      ),
    },
    {
      id: 'passenger_id',
      accessorKey: 'passenger_id',
      header: 'Passenger ID',
      size: 115,
      cell: ({ getValue }) => (
        <span className="font-mono text-xs text-slate-500">{String(getValue())}</span>
      ),
    },
    {
      id: 'status',
      accessorKey: 'status',
      header: 'Status',
      size: 120,
      cell: ({ getValue }) => (
        <StatusBadge status={String(getValue())} />
      ),
    },
    {
      id: 'weight_kg',
      accessorKey: 'weight_kg',
      header: 'Weight (kg)',
      size: 95,
      cell: ({ getValue }) => (
        <span className="text-xs text-slate-400 tabular-nums">
          {Number(getValue()).toFixed(1)} kg
        </span>
      ),
    },
    {
      id: 'carousel',
      accessorKey: 'carousel',
      header: 'Carousel',
      size: 90,
      cell: ({ getValue }) => (
        <span className="text-xs text-slate-400">{String(getValue()) || '—'}</span>
      ),
    },
    {
      id: 'tag_scanned',
      accessorKey: 'tag_scanned',
      header: 'Tag Scanned',
      size: 95,
      cell: ({ getValue }) => {
        const v = getValue();
        const scanned = v === true || v === 'true' || v === '1' || v === 'yes' || v === 'True';
        return scanned
          ? <span className="text-emerald-400 text-xs font-medium">✓</span>
          : <span className="text-slate-600 text-xs">—</span>;
      },
    },
  ], []);

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId: (row) => row.bag_id,
  });

  const { rows } = table.getRowModel();

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 36,
    overscan: 8,
  });

  const virtualItems = rowVirtualizer.getVirtualItems();
  const totalSize = rowVirtualizer.getTotalSize();

  return (
    <div className="panel overflow-hidden flex flex-col">
      {/* Panel header */}
      <div className="panel-header">
        <span className="panel-title">Baggage Manifest</span>
        <div className="flex items-center gap-2">
          {riskCount > 0 && (
            <span className="badge badge-red gap-1 flex items-center">
              <AlertTriangle size={10} />
              {riskCount} at risk
            </span>
          )}
          <span className="text-xs text-slate-500">{rows.length} shown</span>
        </div>
      </div>

      {/* Filters */}
      <div className="p-3 border-b border-border space-y-2 flex-shrink-0">
        {/* Search */}
        <div className="relative">
          <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            placeholder="Search bag ID, flight, passenger, carousel…"
            value={search}
            onChange={e => onSearch(e.target.value)}
            aria-label="Search baggage"
            className="w-full pl-8 pr-3 py-1.5 bg-surface-3 border border-border rounded text-xs text-slate-300 placeholder-slate-600 focus:border-blue-500/40 focus:outline-none transition-colors"
          />
        </div>
        {/* Status filter buttons */}
        <div
          className="flex gap-1 overflow-x-auto"
          role="group"
          aria-label="Filter by status"
          style={{ scrollbarWidth: 'none' }}
        >
          {STATUS_LIST.map(s => (
            <button
              key={s}
              onClick={() => onStatusFilter(s)}
              aria-pressed={statusFilter === s}
              className={cn(
                'px-2 py-0.5 rounded text-xs font-medium whitespace-nowrap transition-colors flex-shrink-0',
                statusFilter === s
                  ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                  : 'text-slate-500 border border-transparent hover:text-slate-300',
              )}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Table header */}
      <div className="shrink-0">
        <table className="w-full text-xs" role="grid">
          <thead>
            {table.getHeaderGroups().map(hg => (
              <tr key={hg.id} className="border-b border-border bg-surface-2">
                {hg.headers.map(header => (
                  <th
                    key={header.id}
                    scope="col"
                    className="px-3 py-2 text-left font-semibold text-slate-500 uppercase tracking-wider select-none"
                    style={{ width: header.getSize() }}
                  >
                    {header.isPlaceholder ? null : (
                      <div
                        className={cn(
                          'flex items-center gap-1',
                          header.column.getCanSort() && 'cursor-pointer hover:text-slate-300',
                        )}
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {header.column.getIsSorted() === 'asc' && <ChevronUp size={10} />}
                        {header.column.getIsSorted() === 'desc' && <ChevronDown size={10} />}
                      </div>
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
        </table>
      </div>

      {/* Virtual scroll body */}
      <div ref={parentRef} className="flex-1 overflow-auto min-h-0">
        {rows.length === 0 ? (
          <div className="flex items-center justify-center h-32 text-sm text-slate-500">
            No baggage records found
          </div>
        ) : (
          <div style={{ height: `${totalSize}px`, position: 'relative' }}>
            <table className="w-full text-xs" role="grid" aria-label="Baggage manifest">
              <tbody>
                {virtualItems.map(virtualRow => {
                  const row = rows[virtualRow.index];
                  const isRisk =
                    row.original.status === 'Lost' || row.original.status === 'Delayed';
                  return (
                    <tr
                      key={row.id}
                      data-index={virtualRow.index}
                      ref={rowVirtualizer.measureElement}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        transform: `translateY(${virtualRow.start}px)`,
                        willChange: 'transform',
                      }}
                      className={cn(
                        'border-b border-border/50 transition-colors duration-100',
                        isRisk
                          ? 'bg-red-500/5 border-l-2 border-l-red-500'
                          : 'hover:bg-surface-2',
                      )}
                    >
                      {row.getVisibleCells().map(cell => (
                        <td key={cell.id} className="px-3 py-2 align-middle">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function BaggageControl() {
  const baggage = useAppStore(s => s.data.baggage);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<BaggageStatus | 'All'>('All');

  // ── Computed stats ──────────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const counts: Partial<Record<BaggageStatus, number>> = {};
    let totalWeight = 0;
    baggage.forEach(b => {
      counts[b.status] = (counts[b.status] ?? 0) + 1;
      totalWeight += Number(b.weight_kg) || 0;
    });
    const lostCount    = counts['Lost']     ?? 0;
    const delayedCount = counts['Delayed']  ?? 0;
    const loadedCount  = counts['Loaded']   ?? 0;
    const scanningCount = counts['Scanning'] ?? 0;
    return {
      total: baggage.length,
      counts,
      totalWeight,
      loadedCount,
      scanningCount,
      lostCount,
      delayedCount,
      riskCount: lostCount + delayedCount,
    };
  }, [baggage]);

  // ── Pie data ────────────────────────────────────────────────────────────────
  const pieData = useMemo(
    () => Object.entries(stats.counts).map(([name, value]) => ({ name, value: value ?? 0 })),
    [stats.counts],
  );

  // ── Carousel bar data ───────────────────────────────────────────────────────
  const carouselData = useMemo(() => {
    const map: Record<string, number> = {};
    baggage.forEach(b => {
      if (b.carousel) map[b.carousel] = (map[b.carousel] ?? 0) + 1;
    });
    return Object.entries(map)
      .map(([carousel, count]) => ({ carousel, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [baggage]);

  // ── Filtered manifest ───────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    let result = baggage;
    if (statusFilter !== 'All') result = result.filter(b => b.status === statusFilter);
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        b =>
          b.bag_id?.toLowerCase().includes(q) ||
          b.flight_id?.toLowerCase().includes(q) ||
          b.passenger_id?.toLowerCase().includes(q) ||
          b.carousel?.toLowerCase().includes(q),
      );
    }
    return result;
  }, [baggage, statusFilter, search]);

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4">
      {/* ── Section header ─────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Luggage size={16} className="text-blue-400" />
          <h2 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
            Baggage Control
          </h2>
        </div>
        {stats.riskCount > 0 && (
          <span className="badge badge-red gap-1 flex items-center">
            <AlertTriangle size={10} />
            {stats.riskCount} at risk
          </span>
        )}
      </div>

      {/* ── Row 1: Metric cards (6 cards) ──────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <MetricCard
          label="Total Bags"
          value={stats.total.toLocaleString()}
          accent="blue"
        />
        <MetricCard
          label="Total Weight"
          value={`${(stats.totalWeight / 1000).toFixed(1)}t`}
          subValue={`${stats.totalWeight.toFixed(0)} kg`}
          accent="cyan"
        />
        <MetricCard
          label="Loaded"
          value={stats.loadedCount.toLocaleString()}
          accent="green"
        />
        <MetricCard
          label="Scanning"
          value={stats.scanningCount.toLocaleString()}
          accent="blue"
        />
        <MetricCard
          label="Delayed"
          value={stats.delayedCount.toLocaleString()}
          accent="amber"
        />
        <MetricCard
          label="Lost"
          value={stats.lostCount.toLocaleString()}
          accent="red"
          className={stats.lostCount > 0 ? 'shadow-[0_0_16px_rgba(239,68,68,0.25)]' : ''}
        />
      </div>

      {/* ── Row 2: Status donut (col-span-5) + Carousel chart (col-span-7) ── */}
      <div className="grid grid-cols-12 gap-4" style={{ minHeight: 220 }}>
        <div className="col-span-12 md:col-span-5">
          <StatusDonut data={pieData} />
        </div>
        <div className="col-span-12 md:col-span-7">
          <CarouselChart data={carouselData} />
        </div>
      </div>

      {/* ── Row 3: Baggage manifest ─────────────────────────────────────────── */}
      <div style={{ minHeight: 420 }} className="flex flex-col">
        <ManifestTable
          data={filtered}
          statusFilter={statusFilter}
          onStatusFilter={setStatusFilter}
          search={search}
          onSearch={setSearch}
          riskCount={stats.riskCount}
        />
      </div>
    </div>
  );
}
