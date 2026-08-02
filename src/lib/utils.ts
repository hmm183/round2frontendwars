import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { FlightStatus, BaggageStatus, Priority, MaintenanceStatus } from '../types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// ============================================================
// Status → Color mappings
// ============================================================

export function flightStatusColor(status: FlightStatus): string {
  const map: Record<FlightStatus, string> = {
    Scheduled: 'text-blue-400',
    Boarding: 'text-emerald-400',
    'Gate Closing': 'text-amber-400',
    Departed: 'text-slate-400',
    Landed: 'text-cyan-400',
    Cancelled: 'text-red-400',
    Delayed: 'text-amber-400',
    Taxiing: 'text-violet-400',
  };
  return map[status] ?? 'text-slate-400';
}

export function flightStatusBadge(status: FlightStatus): string {
  const map: Record<FlightStatus, string> = {
    Scheduled: 'badge-blue',
    Boarding: 'badge-green',
    'Gate Closing': 'badge-amber',
    Departed: 'badge-gray',
    Landed: 'badge-blue',
    Cancelled: 'badge-red',
    Delayed: 'badge-amber',
    Taxiing: 'badge-violet',
  };
  return map[status] ?? 'badge-gray';
}

export function baggageStatusColor(status: BaggageStatus): string {
  const map: Record<BaggageStatus, string> = {
    Loaded: 'text-emerald-400',
    Scanning: 'text-blue-400',
    Delayed: 'text-amber-400',
    Transferred: 'text-cyan-400',
    Lost: 'text-red-400',
    'In Transit': 'text-violet-400',
    Delivered: 'text-emerald-400',
  };
  return map[status] ?? 'text-slate-400';
}

export function priorityColor(priority: Priority): string {
  const map: Record<Priority, string> = {
    Critical: 'text-red-400',
    High: 'text-amber-400',
    Medium: 'text-blue-400',
    Low: 'text-slate-400',
  };
  return map[priority] ?? 'text-slate-400';
}

export function priorityBadge(priority: Priority): string {
  const map: Record<Priority, string> = {
    Critical: 'badge-red',
    High: 'badge-amber',
    Medium: 'badge-blue',
    Low: 'badge-gray',
  };
  return map[priority] ?? 'badge-gray';
}

export function maintenanceStatusColor(status: MaintenanceStatus): string {
  const map: Record<MaintenanceStatus, string> = {
    Open: 'text-red-400',
    'In Progress': 'text-amber-400',
    Resolved: 'text-emerald-400',
    Deferred: 'text-slate-400',
  };
  return map[status] ?? 'text-slate-400';
}

// ============================================================
// Time / Date utilities
// ============================================================

export function formatTime(dateStr: string): string {
  if (!dateStr || dateStr === 'N/A' || dateStr === '') return '--:--';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '--:--';
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  } catch {
    return '--:--';
  }
}

export function formatDate(dateStr: string): string {
  if (!dateStr || dateStr === 'N/A' || dateStr === '') return '---';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '---';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return '---';
  }
}

export function formatDateTime(dateStr: string): string {
  if (!dateStr || dateStr === 'N/A' || dateStr === '') return '---';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '---';
    return d.toLocaleString('en-US', {
      month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: false
    });
  } catch {
    return '---';
  }
}

export function timeAgo(dateStr: string): string {
  if (!dateStr || dateStr === 'N/A') return '';
  try {
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24) return `${diffH}h ago`;
    return `${Math.floor(diffH / 24)}d ago`;
  } catch {
    return '';
  }
}

export function minutesToHHMM(minutes: number): string {
  if (!minutes || isNaN(minutes)) return '0:00';
  const h = Math.floor(Math.abs(minutes) / 60);
  const m = Math.abs(minutes) % 60;
  const sign = minutes < 0 ? '-' : '';
  return `${sign}${h}:${m.toString().padStart(2, '0')}`;
}

// ============================================================
// Number formatting
// ============================================================

export function formatNumber(n: number): string {
  if (n === undefined || n === null || isNaN(n)) return '0';
  return new Intl.NumberFormat('en-US').format(n);
}

export function formatCurrency(n: number): string {
  if (n === undefined || n === null || isNaN(n)) return '$0';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
}

export function formatPercent(n: number, decimals = 0): string {
  return `${n.toFixed(decimals)}%`;
}

// ============================================================
// Misc
// ============================================================

export function generateId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function groupBy<T>(arr: T[], key: keyof T): Record<string, T[]> {
  return arr.reduce((acc, item) => {
    const k = String(item[key]);
    if (!acc[k]) acc[k] = [];
    acc[k].push(item);
    return acc;
  }, {} as Record<string, T[]>);
}

export function unique<T>(arr: T[]): T[] {
  return [...new Set(arr)];
}

export function average(arr: number[]): number {
  if (!arr.length) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

export function sum(arr: number[]): number {
  return arr.reduce((a, b) => a + b, 0);
}
