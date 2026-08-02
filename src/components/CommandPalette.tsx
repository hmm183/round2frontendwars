import { useState, useMemo, useEffect, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../store';
import { cn, formatTime } from '../lib/utils';
import { StatusBadge } from './ui/StatusBadge';
import { Search, Plane, Users, Wrench, UserCheck, X, ArrowRight, DoorOpen, Clock } from 'lucide-react';
import Fuse from 'fuse.js';
import type { NavSection } from '../types';

interface CommandResult {
  type: 'flight' | 'passenger' | 'gate' | 'maintenance' | 'staff';
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  section: NavSection;
  flightId?: string;
}

export function CommandPalette() {
  const {
    data,
    commandPaletteOpen,
    toggleCommandPalette,
    setActiveSection,
    setSelectedFlight,
    recentSearches,
    setRecentSearch,
  } = useAppStore(useShallow(s => ({
    data: s.data,
    commandPaletteOpen: s.commandPaletteOpen,
    toggleCommandPalette: s.toggleCommandPalette,
    setActiveSection: s.setActiveSection,
    setSelectedFlight: s.setSelectedFlight,
    recentSearches: s.recentSearches,
    setRecentSearch: s.setRecentSearch,
  })));

  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (commandPaletteOpen) {
      setSearch('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [commandPaletteOpen]);

  const allItems = useMemo((): CommandResult[] => {
    const items: CommandResult[] = [];
    data.flights.forEach(f => {
      items.push({
        type: 'flight', id: f.flight_id,
        title: `${f.flight_id} — ${f.airline}`,
        subtitle: `${f.origin} → ${f.destination} · Gate ${f.gate} · Dep ${formatTime(f.scheduled_departure)}`,
        badge: f.status,
        section: 'flights',
        flightId: f.flight_id,
      });
    });
    data.passengers.slice(0, 300).forEach(p => {
      items.push({
        type: 'passenger', id: p.passenger_id,
        title: p.name || p.passenger_id,
        subtitle: `Flight ${p.flight_id} · Seat ${p.seat}`,
        section: 'passengers',
      });
    });
    data.maintenance.filter(m => m.status !== 'Resolved').forEach(m => {
      items.push({
        type: 'maintenance', id: m.log_id,
        title: `${m.aircraft_id}: ${m.issue_type}`,
        subtitle: `${m.priority} priority · ${m.status}`,
        badge: m.priority,
        section: 'maintenance',
      });
    });
    return items;
  }, [data.flights, data.passengers, data.maintenance]);

  const fuse = useMemo(() => new Fuse(allItems, {
    keys: ['title', 'subtitle', 'id'],
    threshold: 0.35,
    minMatchCharLength: 2,
  }), [allItems]);

  // When query is empty (< 2 chars), show top 8 results; otherwise show fuse results
  const showRecentSearches = search.length < 2;

  const results = useMemo(() => {
    if (!search || search.length < 2) return allItems.slice(0, 8);
    return fuse.search(search).slice(0, 10).map(r => r.item);
  }, [search, fuse, allItems]);

  useEffect(() => setSelectedIndex(0), [results]);

  const navigate = (r: CommandResult) => {
    setActiveSection(r.section);
    if (r.type === 'flight') setSelectedFlight(r.flightId ?? r.id);
    if (search.trim() !== '') setRecentSearch(search.trim());
    toggleCommandPalette();
    setSearch('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(i => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(i => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      navigate(results[selectedIndex]);
    } else if (e.key === 'Escape') {
      toggleCommandPalette();
    }
  };

  if (!commandPaletteOpen) return null;

  const ICONS = {
    flight: <Plane size={11} className="text-blue-400" />,
    passenger: <Users size={11} className="text-cyan-400" />,
    gate: <DoorOpen size={11} className="text-violet-400" />,
    maintenance: <Wrench size={11} className="text-amber-400" />,
    staff: <UserCheck size={11} className="text-slate-400" />,
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh]"
      onClick={toggleCommandPalette}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

      {/* Panel */}
      <div
        className="relative w-full max-w-xl mx-4 bg-surface border border-border rounded-xl shadow-glow-blue overflow-hidden animate-fade-in"
        onClick={e => e.stopPropagation()}
      >
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
          <Search size={14} className="text-slate-400 flex-shrink-0" />
          <input
            ref={inputRef}
            type="search"
            placeholder="Search flights, passengers, gates, maintenance..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            onKeyDown={handleKeyDown}
            aria-label="Command palette search"
            className="flex-1 bg-transparent text-sm text-slate-200 placeholder-slate-600 outline-none"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="text-slate-600 hover:text-slate-400 transition-colors"
              aria-label="Clear"
            >
              <X size={13} />
            </button>
          )}
          <kbd className="kbd text-xxs">Esc</kbd>
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto no-scrollbar">
          {/* Recent searches — only shown when query is empty */}
          {showRecentSearches && recentSearches.length > 0 && (
            <>
              <div className="px-4 py-2 text-xxs text-slate-600 uppercase tracking-wider">Recent</div>
              {recentSearches.slice(0, 5).map((q, i) => (
                <button
                  key={`recent-${i}`}
                  onClick={() => setSearch(q)}
                  className="w-full flex items-center gap-3 px-4 py-2 text-left hover:bg-surface-2 transition-colors"
                >
                  <div className="flex-shrink-0 w-6 h-6 rounded bg-surface-3 border border-border/50 flex items-center justify-center">
                    <Clock size={12} className="text-slate-500" />
                  </div>
                  <span className="text-xs text-slate-400 truncate">{q}</span>
                </button>
              ))}
            </>
          )}

          {/* Results list */}
          {results.length === 0 ? (
            <div className="p-6 text-center text-slate-500 text-sm">No results found</div>
          ) : (
            <>
              {!search && (
                <div className="px-4 py-2 text-xxs text-slate-600 uppercase tracking-wider">
                  {recentSearches.length > 0 ? 'All' : 'Recent / All'}
                </div>
              )}
              {results.map((r, i) => (
                <button
                  key={`${r.type}-${r.id}-${i}`}
                  onClick={() => navigate(r)}
                  className={cn(
                    'w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors',
                    i === selectedIndex ? 'bg-blue-500/15' : 'hover:bg-surface-2'
                  )}
                  onMouseEnter={() => setSelectedIndex(i)}
                >
                  <div className="flex-shrink-0 w-6 h-6 rounded bg-surface-3 border border-border/50 flex items-center justify-center">
                    {ICONS[r.type]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-slate-200 truncate">{r.title}</div>
                    <div className="text-xxs text-slate-500 truncate">{r.subtitle}</div>
                  </div>
                  {r.badge && <StatusBadge status={r.badge} />}
                  <ArrowRight size={10} className="text-slate-600 flex-shrink-0" />
                </button>
              ))}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2 border-t border-border flex items-center gap-3 bg-surface-2">
          <span className="text-xxs text-slate-600">
            <kbd className="kbd mr-1">↑↓</kbd> navigate
            <kbd className="kbd mx-1">↵</kbd> select
          </span>
          <span className="flex-1" />
          <span className="text-xxs text-slate-600">{results.length} results</span>
        </div>
      </div>
    </div>
  );
}
