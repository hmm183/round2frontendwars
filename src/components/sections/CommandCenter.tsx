import { useState, useMemo, useEffect, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../store';
import { cn } from '../../lib/utils';
import { StatusBadge } from '../ui/StatusBadge';
import {
  Search, Plane, DoorOpen, Users, Wrench, UserCheck,
  Terminal, X, ArrowRight, Clock,
} from 'lucide-react';
import Fuse from 'fuse.js';
import type { NavSection } from '../../types';

interface SearchResult {
  type: 'flight' | 'passenger' | 'gate' | 'maintenance' | 'staff';
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  section: NavSection;
}

const KEYBOARD_SHORTCUTS = [
  { key: 'Ctrl+K', desc: 'Open command palette' },
  { key: 'Ctrl+1', desc: 'Global Dashboard' },
  { key: 'Ctrl+2', desc: 'Flight Operations' },
  { key: 'Ctrl+3', desc: 'Gate Operations' },
  { key: 'Ctrl+4', desc: 'Passenger Operations' },
  { key: 'Ctrl+5', desc: 'Baggage Control' },
  { key: 'Ctrl+6', desc: 'Security Operations' },
  { key: 'Ctrl+7', desc: 'Maintenance Control' },
  { key: 'Ctrl+8', desc: 'Staff Operations' },
  { key: 'Ctrl+9', desc: 'Analytics' },
  { key: 'Ctrl+0', desc: 'Command Center' },
  { key: '/', desc: 'Focus search' },
  { key: 'Esc', desc: 'Close dialogs / blur search' },
  { key: '↑↓', desc: 'Navigate search results' },
  { key: 'Enter', desc: 'Select result' },
];

const RESULT_ICONS: Record<SearchResult['type'], React.ReactNode> = {
  flight: <Plane size={12} className="text-blue-400" />,
  passenger: <Users size={12} className="text-cyan-400" />,
  gate: <DoorOpen size={12} className="text-violet-400" />,
  maintenance: <Wrench size={12} className="text-amber-400" />,
  staff: <UserCheck size={12} className="text-blue-300" />,
};

export function CommandCenter() {
  const { data, recentSearches, setActiveSection, setSelectedFlight, setRecentSearch } =
    useAppStore(useShallow(s => ({
      data: s.data,
      recentSearches: s.recentSearches,
      setActiveSection: s.setActiveSection,
      setSelectedFlight: s.setSelectedFlight,
      setRecentSearch: s.setRecentSearch,
    })));

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-focus on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // "/" shortcut to focus input
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement !== inputRef.current) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  // Build Fuse.js index from data
  const fuseIndex = useMemo(() => {
    const items: SearchResult[] = [
      ...data.flights.map(f => ({
        type: 'flight' as const,
        id: f.flight_id,
        title: `${f.flight_id} — ${f.airline}`,
        subtitle: `${f.origin} → ${f.destination} · Gate ${f.gate || '—'}`,
        badge: f.status,
        section: 'flights' as NavSection,
      })),
      ...data.passengers.slice(0, 500).map(p => ({
        type: 'passenger' as const,
        id: p.passenger_id,
        title: p.name,
        subtitle: `Flight ${p.flight_id} · Seat ${p.seat}`,
        section: 'passengers' as NavSection,
      })),
      ...data.maintenance.filter(m => m.status !== 'Resolved').map(m => ({
        type: 'maintenance' as const,
        id: m.log_id,
        title: `${m.aircraft_id} — ${m.issue_type}`,
        subtitle: `${m.priority} · ${m.status}`,
        badge: m.priority,
        section: 'maintenance' as NavSection,
      })),
      ...data.staffShifts.map(s => ({
        type: 'staff' as const,
        id: s.shift_id,
        title: s.staff_id,
        subtitle: `${s.role} · ${s.area}`,
        section: 'staff' as NavSection,
      })),
    ];
    return new Fuse(items, {
      keys: ['title', 'subtitle', 'id'],
      threshold: 0.3,
      includeScore: true,
    });
  }, [data.flights, data.passengers, data.maintenance, data.staffShifts]);

  // Compute results
  const results = useMemo((): SearchResult[] => {
    if (query.length < 2) return [];
    return fuseIndex.search(query).slice(0, 20).map(r => r.item);
  }, [query, fuseIndex]);

  // Reset selected index when results change
  useEffect(() => {
    setSelectedIndex(0);
  }, [results]);

  // Keyboard navigation via window listener (works even when input is focused)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!results.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(i => Math.min(i + 1, results.length - 1));
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(i => Math.max(i - 1, 0));
      }
      if (e.key === 'Enter') {
        const result = results[selectedIndex];
        if (result) {
          setActiveSection(result.section);
          if (result.type === 'flight') setSelectedFlight(result.id);
          if (query.trim()) setRecentSearch(query.trim());
          setQuery('');
          setSelectedIndex(0);
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [results, selectedIndex, query, setActiveSection, setSelectedFlight, setRecentSearch]);

  // Escape blurs input without navigating away
  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      inputRef.current?.blur();
    }
  };

  const handleResultClick = (result: SearchResult) => {
    setActiveSection(result.section);
    if (result.type === 'flight') setSelectedFlight(result.id);
    if (query.trim()) setRecentSearch(query.trim());
    setQuery('');
    setSelectedIndex(0);
  };

  const openMaintenanceCount = data.maintenance.filter(m => m.status !== 'Resolved').length;

  return (
    <div className="h-full flex gap-4 p-4 overflow-hidden">
      {/* ── Left column: search input + results ── */}
      <div className="flex-1 flex flex-col gap-4 min-w-0 overflow-y-auto">
        {/* Header */}
        <div>
          <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <Terminal size={16} className="text-blue-400" />
            Command Center
          </h2>
          <p className="text-xxs text-slate-500 mt-0.5">
            Universal search — flights, passengers, maintenance, staff
          </p>
        </div>

        {/* Search input */}
        <div className="panel p-4">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              ref={inputRef}
              type="search"
              placeholder='Search anything... (press "/" to focus)'
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={handleInputKeyDown}
              aria-label="Universal search"
              aria-autocomplete="list"
              aria-controls="search-results"
              className="w-full pl-10 pr-10 py-3 bg-surface-3 border border-border rounded-lg text-sm text-slate-200 placeholder-slate-600 focus:border-blue-500/60 focus:outline-none focus:ring-1 focus:ring-blue-500/30 transition-all"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-400 transition-colors"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Hint bar */}
          {!query && (
            <div className="flex items-center gap-3 mt-3 text-xxs text-slate-600">
              <span className="flex items-center gap-1.5">
                <kbd className="kbd">↑↓</kbd> navigate
              </span>
              <span className="flex items-center gap-1.5">
                <kbd className="kbd">Enter</kbd> select
              </span>
              <span className="flex items-center gap-1.5">
                <kbd className="kbd">Esc</kbd> blur
              </span>
              <span className="flex items-center gap-1.5">
                <kbd className="kbd">/</kbd> focus
              </span>
            </div>
          )}
        </div>

        {/* Recent searches (shown when query < 2 chars) */}
        {query.length < 2 && recentSearches.length > 0 && (
          <div className="panel p-4">
            <div className="flex items-center gap-2 mb-3">
              <Clock size={12} className="text-slate-500" />
              <span className="text-xxs font-semibold text-slate-500 uppercase tracking-wider">
                Recent Searches
              </span>
            </div>
            <div className="space-y-1">
              {recentSearches.map((term, i) => (
                <button
                  key={`${term}-${i}`}
                  onClick={() => setQuery(term)}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left hover:bg-surface-3 transition-colors"
                >
                  <Clock size={12} className="text-slate-600 flex-shrink-0" />
                  <span className="text-xs text-slate-300">{term}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Too-short notice */}
        {query.length === 1 && (
          <div className="panel p-4">
            <p className="text-xs text-slate-500 text-center py-2">
              Type at least 2 characters to search
            </p>
          </div>
        )}

        {/* Results list */}
        {query.length >= 2 && (
          <div className="panel p-4">
            {results.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-4">
                No results for "{query}"
              </p>
            ) : (
              <div
                id="search-results"
                role="listbox"
                aria-label="Search results"
                className="space-y-1"
              >
                <p className="text-xxs text-slate-600 mb-2">
                  {results.length} result{results.length !== 1 ? 's' : ''}
                </p>
                {results.map((result, i) => (
                  <button
                    key={`${result.type}-${result.id}-${i}`}
                    role="option"
                    aria-selected={i === selectedIndex}
                    onClick={() => handleResultClick(result)}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors',
                      i === selectedIndex
                        ? 'bg-blue-500/15 border border-blue-500/20'
                        : 'hover:bg-surface-3 border border-transparent'
                    )}
                  >
                    {/* Type icon */}
                    <div className="flex-shrink-0 w-6 h-6 rounded bg-surface-3 flex items-center justify-center">
                      {RESULT_ICONS[result.type]}
                    </div>

                    {/* Text */}
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium text-slate-200 truncate">
                        {result.title}
                      </div>
                      <div className="text-xxs text-slate-500 truncate">
                        {result.subtitle}
                      </div>
                    </div>

                    {/* Badge */}
                    {result.badge && (
                      <StatusBadge status={result.badge} />
                    )}

                    {/* Type label */}
                    <span className="badge-gray text-xxs capitalize flex-shrink-0">
                      {result.type}
                    </span>

                    <ArrowRight size={10} className="text-slate-600 flex-shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Right column: shortcuts + data index ── */}
      <div className="w-72 flex-shrink-0 flex flex-col gap-4 overflow-y-auto">
        {/* Keyboard Shortcuts Panel */}
        <div className="panel overflow-hidden">
          <div className="panel-header">
            <span className="panel-title">Keyboard Shortcuts</span>
          </div>
          <div className="p-3 space-y-1.5">
            {KEYBOARD_SHORTCUTS.map(shortcut => (
              <div key={shortcut.key} className="flex items-center gap-3">
                <kbd className="kbd font-mono text-xxs min-w-fit flex-shrink-0">
                  {shortcut.key}
                </kbd>
                <span className="text-xxs text-slate-400">{shortcut.desc}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Data Index Panel */}
        <div className="panel overflow-hidden">
          <div className="panel-header">
            <span className="panel-title">Data Index</span>
          </div>
          <div className="p-3 space-y-2">
            {[
              {
                label: 'Flights',
                value: data.flights.length,
                color: 'text-blue-400',
                note: 'indexed',
              },
              {
                label: 'Passengers',
                value: data.passengers.length,
                color: 'text-cyan-400',
                note: 'first 500 indexed',
              },
              {
                label: 'Maintenance (open)',
                value: openMaintenanceCount,
                color: 'text-amber-400',
                note: 'non-resolved',
              },
              {
                label: 'Staff',
                value: data.staffShifts.length,
                color: 'text-blue-300',
                note: 'indexed',
              },
              {
                label: 'Baggage',
                value: data.baggage.length,
                color: 'text-emerald-400',
                note: 'records',
              },
              {
                label: 'Security',
                value: data.security.length,
                color: 'text-violet-400',
                note: 'screenings',
              },
              {
                label: 'Retail',
                value: data.retail.length,
                color: 'text-rose-400',
                note: 'transactions',
              },
            ].map(item => (
              <div key={item.label} className="flex items-center justify-between">
                <div className="min-w-0">
                  <span className="text-xxs text-slate-400">{item.label}</span>
                  {item.note && (
                    <span className="text-xxs text-slate-600 ml-1">({item.note})</span>
                  )}
                </div>
                <span className={cn('text-sm font-bold tabular-nums flex-shrink-0 ml-2', item.color)}>
                  {item.value.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default CommandCenter;
