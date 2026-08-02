import React, { useState, useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from 'recharts';
import { Users, Clock, UserCheck, Activity, ChevronDown } from 'lucide-react';
import { useAppStore } from '../../store';
import { MetricCard } from '../ui/MetricCard';
import { ProgressBar } from '../ui/ProgressBar';
import { cn, formatDateTime } from '../../lib/utils';
import type { StaffShift } from '../../types';

// ============================================================
// Palette for PieChart
// ============================================================
const AREA_COLORS = [
  '#10b981', '#0ea5e9', '#f59e0b', '#8b5cf6',
  '#06b6d4', '#ef4444', '#f97316', '#ec4899',
  '#84cc16', '#a78bfa',
];

// ============================================================
// By-Role BarChart
// ============================================================
interface RoleChartProps {
  data: { role: string; count: number }[];
}
const RoleBarChart = React.memo(function RoleBarChart({ data }: RoleChartProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
        <XAxis type="number" tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} />
        <YAxis
          type="category"
          dataKey="role"
          width={100}
          tick={{ fill: '#94a3b8', fontSize: 9 }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          contentStyle={{ background: '#0d1526', border: '1px solid #1e3a5f', borderRadius: 6, fontSize: 11 }}
          cursor={{ fill: 'rgba(16,185,129,0.05)' }}
        />
        <Bar dataKey="count" fill="#10b981" radius={[0, 3, 3, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
});

// ============================================================
// Hours-Worked Histogram
// ============================================================
interface HoursChartProps {
  data: { range: string; count: number }[];
}
const HoursHistogram = React.memo(function HoursHistogram({ data }: HoursChartProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 0, right: 4, left: -20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" vertical={false} />
        <XAxis dataKey="range" tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} />
        <Tooltip
          contentStyle={{ background: '#0d1526', border: '1px solid #1e3a5f', borderRadius: 6, fontSize: 11 }}
          cursor={{ fill: 'rgba(6,182,212,0.05)' }}
        />
        <Bar dataKey="count" fill="#06b6d4" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
});

// ============================================================
// Area PieChart
// ============================================================
interface AreaChartProps {
  data: { area: string; count: number }[];
}
const AreaPieChart = React.memo(function AreaPieChart({ data }: AreaChartProps) {
  return (
    <div className="flex items-center gap-4 h-full">
      <div className="w-36 h-36 flex-shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={30}
              outerRadius={56}
              paddingAngle={2}
              dataKey="count"
            >
              {data.map((_, i) => (
                <Cell key={i} fill={AREA_COLORS[i % AREA_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{ background: '#0d1526', border: '1px solid #1e3a5f', borderRadius: 6, fontSize: 10 }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="flex-1 space-y-1.5 overflow-hidden">
        {data.slice(0, 8).map((item, i) => (
          <div key={item.area} className="flex items-center gap-1.5 min-w-0">
            <div
              className="w-2 h-2 rounded-sm flex-shrink-0"
              style={{ backgroundColor: AREA_COLORS[i % AREA_COLORS.length] }}
            />
            <span className="text-xxs text-slate-400 flex-1 truncate">{item.area}</span>
            <span className="text-xxs font-bold text-slate-300 flex-shrink-0">{item.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
});

// ============================================================
// Active badge helper
// ============================================================
function ActiveBadge({ shift, simTime }: { shift: StaffShift; simTime: Date }) {
  const start = new Date(shift.shift_start);
  const end = new Date(shift.shift_end);
  const isActive = start <= simTime && simTime <= end;
  const endingSoon = isActive && (end.getTime() - simTime.getTime()) < 30 * 60 * 1000;

  if (isActive && !endingSoon) {
    return <span className="badge-green">Active</span>;
  }
  if (endingSoon) {
    return <span className="badge-amber">Ending Soon</span>;
  }
  return <span className="badge-gray">Inactive</span>;
}

// ============================================================
// Coverage Gap Panel
// ============================================================
interface CoverageGapPanelProps {
  staffShifts: StaffShift[];
  simTime: Date;
}
function CoverageGapPanel({ staffShifts, simTime }: CoverageGapPanelProps) {
  const gapData = useMemo(() => {
    const allAreas = [...new Set(staffShifts.map(s => s.area).filter(Boolean))].sort();
    return allAreas.map(area => {
      const activeCount = staffShifts.filter(s => {
        if (s.area !== area) return false;
        const start = new Date(s.shift_start);
        const end = new Date(s.shift_end);
        return start <= simTime && simTime <= end;
      }).length;
      return { area, activeCount };
    }).filter(d => d.activeCount < 2); // only show warnings
  }, [staffShifts, simTime]);

  const noCoverage = gapData.filter(d => d.activeCount === 0);
  const lowCoverage = gapData.filter(d => d.activeCount === 1);

  if (noCoverage.length === 0 && lowCoverage.length === 0) {
    return (
      <div className="panel overflow-hidden">
        <div className="panel-header">
          <span className="panel-title">Coverage Gaps</span>
        </div>
        <div className="p-4 text-center text-xxs text-emerald-400">
          All areas have adequate coverage at simulated time
        </div>
      </div>
    );
  }

  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <span className="panel-title">Coverage Gaps</span>
        <span className="text-xxs text-slate-500">
          {noCoverage.length + lowCoverage.length} area(s) need attention
        </span>
      </div>
      <div className="divide-y divide-border/50 max-h-48 overflow-y-auto">
        {noCoverage.map(({ area }, index) => (
          <div key={index} className="flex items-center justify-between px-3 py-2">
            <span className="text-xs text-slate-300">{area}</span>
            <span className="badge-red">No Coverage</span>
          </div>
        ))}
        {lowCoverage.map(({ area }, index) => (
          <div key={index} className="flex items-center justify-between px-3 py-2">
            <span className="text-xs text-slate-300">{area}</span>
            <span className="badge-amber">Low Coverage</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================
// Shift Utilization Table
// ============================================================
interface ShiftUtilizationTableProps {
  staffShifts: StaffShift[];
}
function ShiftUtilizationTable({ staffShifts }: ShiftUtilizationTableProps) {
  const utilData = useMemo(() => {
    const areaMap = new Map<string, { hoursWorked: number; scheduledHours: number }>();
    staffShifts.forEach(s => {
      const area = s.area || 'Unknown';
      const existing = areaMap.get(area) ?? { hoursWorked: 0, scheduledHours: 0 };
      const worked = Number(s.hours_worked) || 0;
      const start = new Date(s.shift_start);
      const end = new Date(s.shift_end);
      const scheduled = isNaN(start.getTime()) || isNaN(end.getTime())
        ? 0
        : (end.getTime() - start.getTime()) / 3600000;
      areaMap.set(area, {
        hoursWorked: existing.hoursWorked + worked,
        scheduledHours: existing.scheduledHours + scheduled,
      });
    });

    return Array.from(areaMap.entries())
      .map(([area, { hoursWorked, scheduledHours }]) => ({
        area,
        utilization: scheduledHours > 0 ? Math.min(100, (hoursWorked / scheduledHours) * 100) : 0,
        hoursWorked: Math.round(hoursWorked * 10) / 10,
        scheduledHours: Math.round(scheduledHours * 10) / 10,
      }))
      .sort((a, b) => b.utilization - a.utilization);
  }, [staffShifts]);

  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <span className="panel-title">Shift Utilization by Area</span>
      </div>
      <div className="divide-y divide-border/50 max-h-56 overflow-y-auto">
        {utilData.map(({ area, utilization, hoursWorked, scheduledHours }, index) => (
          <div key={index} className="px-3 py-2.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-300">{area}</span>
              <span className={cn(
                'text-xs font-bold tabular-nums',
                utilization >= 90 ? 'text-emerald-400' :
                utilization >= 60 ? 'text-amber-400' : 'text-red-400'
              )}>
                {utilization.toFixed(1)}%
              </span>
            </div>
            <ProgressBar
              value={utilization}
              color={utilization >= 90 ? 'bg-emerald-500' : utilization >= 60 ? 'bg-amber-500' : 'bg-red-500'}
              height="h-1"
            />
            <div className="text-xxs text-slate-600">
              {hoursWorked}h worked / {scheduledHours}h scheduled
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================
// Main Component
// ============================================================
export default function StaffOps() {
  const staffShifts = useAppStore(s => s.data.staffShifts);
  const simulatedTime = useAppStore(s => s.simulation.simulatedTime);
  const simTime = new Date(simulatedTime);

  const [roleFilter, setRoleFilter] = useState('All');
  const [areaFilter, setAreaFilter] = useState('All');
  const [roleDropdownOpen, setRoleDropdownOpen] = useState(false);

  // ── Metric Cards ────────────────────────────────────────────
  const metrics = useMemo(() => {
    const totalShifts = staffShifts.length;
    const uniqueStaff = new Set(staffShifts.map(s => s.staff_id)).size;
    const currentlyActive = staffShifts.filter(s => {
      const start = new Date(s.shift_start);
      const end = new Date(s.shift_end);
      return start <= simTime && simTime <= end;
    }).length;
    const totalHours = staffShifts.reduce((sum, s) => sum + (Number(s.hours_worked) || 0), 0);
    const avgHours = totalShifts > 0 ? Math.round((totalHours / totalShifts) * 10) / 10 : 0;
    return { totalShifts, uniqueStaff, currentlyActive, avgHours };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staffShifts, simulatedTime]);

  // ── By-Role chart data ──────────────────────────────────────
  const roleChartData = useMemo(() => {
    const map: Record<string, number> = {};
    staffShifts.forEach(s => { map[s.role] = (map[s.role] || 0) + 1; });
    return Object.entries(map)
      .map(([role, count]) => ({ role, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }, [staffShifts]);

  // ── Hours histogram data ────────────────────────────────────
  const hoursHistData = useMemo(() => {
    const bins: Record<string, number> = {
      '0-4h': 0, '4-6h': 0, '6-8h': 0, '8-10h': 0, '>10h': 0,
    };
    staffShifts.forEach(s => {
      const h = Number(s.hours_worked) || 0;
      if (h < 4) bins['0-4h']++;
      else if (h < 6) bins['4-6h']++;
      else if (h < 8) bins['6-8h']++;
      else if (h < 10) bins['8-10h']++;
      else bins['>10h']++;
    });
    return Object.entries(bins).map(([range, count]) => ({ range, count }));
  }, [staffShifts]);

  // ── Area pie data ───────────────────────────────────────────
  const areaPieData = useMemo(() => {
    const map: Record<string, number> = {};
    staffShifts.forEach(s => { map[s.area] = (map[s.area] || 0) + 1; });
    return Object.entries(map)
      .map(([area, count]) => ({ area, count }))
      .sort((a, b) => b.count - a.count);
  }, [staffShifts]);

  // ── Filter button data ──────────────────────────────────────
  const uniqueRoles = useMemo(
    () => ['All', ...Array.from(new Set(staffShifts.map(s => s.role))).sort()],
    [staffShifts]
  );
  const uniqueAreas = useMemo(
    () => ['All', ...Array.from(new Set(staffShifts.map(s => s.area))).sort()],
    [staffShifts]
  );

  const visibleRoles = uniqueRoles.slice(0, 7);   // "All" + top 6
  const overflowRoles = uniqueRoles.slice(7);

  // ── Filtered roster ─────────────────────────────────────────
  const filtered = useMemo(() => {
    let result = staffShifts;
    if (roleFilter !== 'All') result = result.filter(s => s.role === roleFilter);
    if (areaFilter !== 'All') result = result.filter(s => s.area === areaFilter);
    return result;
  }, [staffShifts, roleFilter, areaFilter]);

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4">
      {/* ── Row 1: Metric Cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <MetricCard
          label="Total Shifts"
          value={metrics.totalShifts.toLocaleString()}
          icon={<Clock size={14} />}
          accent="blue"
        />
        <MetricCard
          label="Unique Staff"
          value={metrics.uniqueStaff.toLocaleString()}
          icon={<Users size={14} />}
          accent="cyan"
        />
        <MetricCard
          label="Currently Active"
          value={metrics.currentlyActive.toLocaleString()}
          icon={<Activity size={14} />}
          accent="green"
        />
        <MetricCard
          label="Avg Hours Worked"
          value={`${metrics.avgHours}h`}
          icon={<UserCheck size={14} />}
          accent="violet"
        />
      </div>

      {/* ── Row 2: Charts ── */}
      <div className="grid grid-cols-12 gap-4">
        {/* By-Role BarChart */}
        <div className="col-span-12 md:col-span-4 panel overflow-hidden">
          <div className="panel-header">
            <span className="panel-title">Staff by Role</span>
          </div>
          <div className="p-3 h-56">
            <RoleBarChart data={roleChartData} />
          </div>
        </div>

        {/* Hours Histogram */}
        <div className="col-span-12 md:col-span-4 panel overflow-hidden">
          <div className="panel-header">
            <span className="panel-title">Hours Worked Distribution</span>
          </div>
          <div className="p-3 h-56">
            <HoursHistogram data={hoursHistData} />
          </div>
        </div>

        {/* Area PieChart */}
        <div className="col-span-12 md:col-span-4 panel overflow-hidden">
          <div className="panel-header">
            <span className="panel-title">Staff by Area</span>
          </div>
          <div className="p-3 h-56">
            <AreaPieChart data={areaPieData} />
          </div>
        </div>
      </div>

      {/* ── Row 3: Filters + Roster Table ── */}
      <div className="panel overflow-hidden flex flex-col">
        {/* Filter bar */}
        <div className="p-3 border-b border-border space-y-2 flex-shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Role filters */}
            <span className="text-xxs text-slate-600 uppercase tracking-wider mr-1">Role</span>
            {visibleRoles.map(r => (
              <button
                key={r}
                onClick={() => setRoleFilter(r)}
                className={cn(
                  'px-2 py-0.5 rounded text-xxs font-medium whitespace-nowrap transition-colors',
                  roleFilter === r
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    : 'text-slate-500 border border-border hover:text-slate-300 hover:border-slate-500'
                )}
              >
                {r}
              </button>
            ))}
            {/* Overflow roles dropdown */}
            {overflowRoles.length > 0 && (
              <div className="relative">
                <button
                  onClick={() => setRoleDropdownOpen(o => !o)}
                  className={cn(
                    'px-2 py-0.5 rounded text-xxs font-medium whitespace-nowrap flex items-center gap-1 transition-colors border',
                    overflowRoles.includes(roleFilter)
                      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                      : 'text-slate-500 border-border hover:text-slate-300'
                  )}
                >
                  {overflowRoles.includes(roleFilter) ? roleFilter : 'More'}
                  <ChevronDown size={10} />
                </button>
                {roleDropdownOpen && (
                  <div className="absolute top-full left-0 mt-1 z-30 bg-surface-2 border border-border rounded shadow-xl min-w-32 max-h-48 overflow-y-auto">
                    {overflowRoles.map(r => (
                      <button
                        key={r}
                        onClick={() => { setRoleFilter(r); setRoleDropdownOpen(false); }}
                        className={cn(
                          'w-full text-left px-3 py-1.5 text-xxs hover:bg-surface-3 transition-colors',
                          roleFilter === r ? 'text-emerald-400' : 'text-slate-400'
                        )}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <span className="w-px h-4 bg-border mx-1" />

            {/* Area filters */}
            <span className="text-xxs text-slate-600 uppercase tracking-wider mr-1">Area</span>
            {uniqueAreas.map(a => (
              <button
                key={a}
                onClick={() => setAreaFilter(a)}
                className={cn(
                  'px-2 py-0.5 rounded text-xxs font-medium whitespace-nowrap transition-colors',
                  areaFilter === a
                    ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
                    : 'text-slate-500 border border-border hover:text-slate-300 hover:border-slate-500'
                )}
              >
                {a}
              </button>
            ))}
          </div>
          <div className="text-xxs text-slate-600">
            Showing {filtered.length.toLocaleString()} of {staffShifts.length.toLocaleString()} shifts
          </div>
        </div>

        {/* Table header */}
        <div className="flex items-center gap-2 px-3 py-1.5 border-b border-border bg-surface-2 text-xxs text-slate-600 uppercase tracking-wider flex-shrink-0">
          <div className="w-24">Staff ID</div>
          <div className="w-28">Role</div>
          <div className="w-28">Area</div>
          <div className="w-32">Shift Start</div>
          <div className="w-32">Shift End</div>
          <div className="w-16 text-right">Hours</div>
          <div className="flex-1 text-right">Status</div>
        </div>

        {/* Table rows — virtualised slice for performance */}
        <div className="overflow-y-auto max-h-80">
          {filtered.slice(0, 200).map((s, index) => (
            <div
              key={index}
              className="flex items-center gap-2 px-3 py-2 border-b border-border/40 hover:bg-surface-2 transition-colors text-xs"
            >
              <div className="w-24">
                <div className="font-bold text-slate-200 truncate">{s.staff_id}</div>
                <div className="text-xxs text-slate-600 truncate">{s.shift_id}</div>
              </div>
              <div className="w-28">
                <span className="badge-blue text-xxs">{s.role}</span>
              </div>
              <div className="w-28 text-xxs text-slate-400 truncate">{s.area}</div>
              <div className="w-32 text-xxs font-mono text-slate-400">{formatDateTime(s.shift_start)}</div>
              <div className="w-32 text-xxs font-mono text-slate-400">{formatDateTime(s.shift_end)}</div>
              <div className="w-16 text-right">
                <span className={cn(
                  'text-xs font-bold',
                  Number(s.hours_worked) > 9 ? 'text-amber-400' : 'text-slate-300'
                )}>
                  {s.hours_worked}h
                </span>
              </div>
              <div className="flex-1 flex justify-end">
                <ActiveBadge shift={s} simTime={simTime} />
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="p-8 text-center text-slate-500 text-sm">
              No staff records match your filters
            </div>
          )}
        </div>
      </div>

      {/* ── Row 4: Coverage Gap + Shift Utilization ── */}
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 md:col-span-5">
          <CoverageGapPanel staffShifts={staffShifts} simTime={simTime} />
        </div>
        <div className="col-span-12 md:col-span-7">
          <ShiftUtilizationTable staffShifts={staffShifts} />
        </div>
      </div>
    </div>
  );
}
