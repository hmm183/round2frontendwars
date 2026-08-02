import { Bell, Menu, Pause, Play } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../store';
import { cn } from '../../lib/utils';

// ─── SimulatedTime clock ──────────────────────────────────────────────────────
function SimClock({ simulatedTime }: { simulatedTime: Date }) {
  const hh = simulatedTime.getHours().toString().padStart(2, '0');
  const mm = simulatedTime.getMinutes().toString().padStart(2, '0');
  const ss = simulatedTime.getSeconds().toString().padStart(2, '0');

  return (
    <time
      aria-live="off"
      dateTime={simulatedTime.toISOString()}
      className="font-['IBM_Plex_Mono'] text-sm tabular-nums text-slate-200 tracking-wider"
    >
      {hh}:{mm}:{ss}
    </time>
  );
}

// ─── HealthScore badge ────────────────────────────────────────────────────────
function HealthBadge({ score }: { score: number }) {
  const tier =
    score >= 80 ? 'green' :
    score >= 60 ? 'amber' : 'red';

  const badgeClass =
    tier === 'green'
      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
      : tier === 'amber'
      ? 'bg-amber-500/20 border-amber-500/40 text-amber-400'
      : 'bg-red-500/20 border-red-500/40 text-red-400 shadow-[0_0_12px_rgba(239,68,68,0.4)]';

  const dotClass =
    tier === 'green' ? 'bg-emerald-400' :
    tier === 'amber' ? 'bg-amber-400' : 'bg-red-400';

  return (
    <div className="flex flex-col items-center gap-0.5">
      <span className="text-xxs text-slate-500 uppercase tracking-wider leading-none">HEALTH</span>
      <div className={cn('flex items-center gap-1.5 px-2 py-1 rounded border text-sm font-bold tabular-nums', badgeClass)}>
        <span className={cn('w-1.5 h-1.5 rounded-full animate-pulse flex-shrink-0', dotClass)} />
        {score}
      </div>
    </div>
  );
}

// ─── SimControls ─────────────────────────────────────────────────────────────
function SimControls({
  isRunning,
  speed,
  toggleSimulation,
  setSimulationSpeed,
}: {
  isRunning: boolean;
  speed: 1 | 2 | 5 | 10;
  toggleSimulation: () => void;
  setSimulationSpeed: (s: 1 | 2 | 5 | 10) => void;
}) {
  return (
    <div className="flex items-center gap-1 bg-surface border border-border rounded px-1 py-1">
      {/* Running/paused indicator dot */}
      <span
        className={cn(
          'w-1.5 h-1.5 rounded-full flex-shrink-0 ml-0.5',
          isRunning ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'
        )}
        aria-hidden="true"
      />

      {/* Pause / Play toggle */}
      <button
        onClick={toggleSimulation}
        aria-label={isRunning ? 'Pause simulation' : 'Resume simulation'}
        className="p-1 rounded hover:bg-surface-2 transition-colors"
      >
        {isRunning
          ? <Pause size={11} className="text-emerald-400" />
          : <Play size={11} className="text-slate-400" />
        }
      </button>

      {/* Speed buttons */}
      {([1, 2, 5, 10] as const).map(s => (
        <button
          key={s}
          onClick={() => setSimulationSpeed(s)}
          aria-label={`Simulation speed ${s}x`}
          className={cn(
            'px-1.5 py-0.5 text-xxs font-mono rounded transition-colors',
            speed === s
              ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
              : 'text-slate-500 hover:text-slate-300'
          )}
        >
          {s}×
        </button>
      ))}
    </div>
  );
}

// ─── NotificationBell ─────────────────────────────────────────────────────────
function NotificationBell({
  count,
  onClick,
}: {
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={`Notifications, ${count} unacknowledged`}
      className="relative p-1.5 rounded hover:bg-surface-2 transition-colors"
    >
      <Bell
        size={16}
        className={count > 0 ? 'text-amber-400' : 'text-slate-500'}
      />
      {count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-3.5 px-0.5 rounded-full bg-amber-500 text-black text-xxs font-bold flex items-center justify-center leading-none">
          {count > 9 ? '9+' : count}
        </span>
      )}
    </button>
  );
}

// ─── TopBar ───────────────────────────────────────────────────────────────────
export function TopBar() {
  const {
    stats,
    simulation,
    alerts,
    toggleSimulation,
    setSimulationSpeed,
    toggleSidebar,
    setActiveSection,
  } = useAppStore(useShallow(s => ({
    stats: s.stats,
    simulation: s.simulation,
    alerts: s.alerts,
    toggleSimulation: s.toggleSimulation,
    setSimulationSpeed: s.setSimulationSpeed,
    toggleSidebar: s.toggleSidebar,
    setActiveSection: s.setActiveSection,
  })));

  const unacknowledged = alerts.filter(a => !a.acknowledged).length;

  return (
    <header className="h-14 flex items-center px-3 gap-3 flex-shrink-0 backdrop-blur-md bg-surface/80 border-b border-border">

      {/* Sidebar toggle */}
      <button
        onClick={toggleSidebar}
        aria-label="Toggle sidebar"
        className="p-1.5 rounded text-slate-400 hover:bg-surface-2 hover:text-slate-200 transition-colors flex-shrink-0"
      >
        <Menu size={16} />
      </button>

      {/* DEL Airport branding */}
      <div className="flex items-baseline gap-2 flex-shrink-0">
        <span className="font-['IBM_Plex_Mono'] text-base font-bold text-blue-400 tracking-widest glow-text-blue">
          DEL
        </span>
        <span className="text-xxs text-slate-500 hidden sm:block">
          Indira Gandhi International
        </span>
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* SimulatedTime clock */}
      <div className="flex flex-col items-end flex-shrink-0">
        <SimClock simulatedTime={simulation.simulatedTime} />
        <span className="text-xxs text-slate-600 uppercase tracking-wider leading-none">SIM TIME</span>
      </div>

      <div className="h-4 w-px bg-border flex-shrink-0 hidden sm:block" />

      {/* HealthScore badge */}
      <div className="flex-shrink-0">
        <HealthBadge score={stats.healthScore} />
      </div>

      <div className="h-4 w-px bg-border flex-shrink-0 hidden sm:block" />

      {/* SimControls */}
      <div className="flex-shrink-0 hidden sm:block">
        <SimControls
          isRunning={simulation.isRunning}
          speed={simulation.speed}
          toggleSimulation={toggleSimulation}
          setSimulationSpeed={setSimulationSpeed}
        />
      </div>

      <div className="h-4 w-px bg-border flex-shrink-0" />

      {/* NotificationBell */}
      <NotificationBell
        count={unacknowledged}
        onClick={() => setActiveSection('dashboard')}
      />
    </header>
  );
}
