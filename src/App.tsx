import React, { lazy, Suspense, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from './store';
import { LoadingScreen } from './components/ui/LoadingScreen';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { CommandPalette } from './components/CommandPalette';
import { NotificationToast } from './components/ui/NotificationToast';
import type { NavSection } from './types';

const Dashboard = lazy(() => import('./components/sections/Dashboard'));
const FlightOps = lazy(() => import('./components/sections/FlightOps'));
const GateOps = lazy(() => import('./components/sections/GateOps'));
const PassengerOps = lazy(() => import('./components/sections/PassengerOps'));
const BaggageControl = lazy(() => import('./components/sections/BaggageControl'));
const SecurityOps = lazy(() => import('./components/sections/SecurityOps'));
const MaintenanceControl = lazy(() => import('./components/sections/MaintenanceControl'));
const StaffOps = lazy(() => import('./components/sections/StaffOps'));
const Analytics = lazy(() => import('./components/sections/Analytics'));
const CommandCenter = lazy(() => import('./components/sections/CommandCenter'));

function SectionSkeleton() {
  return (
    <div className="flex-1 p-4 space-y-3 animate-pulse">
      <div className="h-8 bg-surface-2 rounded-lg w-48" />
      <div className="grid grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-24 bg-surface-2 rounded-lg" />
        ))}
      </div>
      <div className="h-64 bg-surface-2 rounded-lg" />
    </div>
  );
}

function SectionView({ section }: { section: NavSection }) {
  const inner = (() => {
    switch (section) {
      case 'dashboard':   return <Dashboard />;
      case 'flights':     return <FlightOps />;
      case 'gates':       return <GateOps />;
      case 'passengers':  return <PassengerOps />;
      case 'baggage':     return <BaggageControl />;
      case 'security':    return <SecurityOps />;
      case 'maintenance': return <MaintenanceControl />;
      case 'staff':       return <StaffOps />;
      case 'analytics':   return <Analytics />;
      case 'command':     return <CommandCenter />;
      default:            return <Dashboard />;
    }
  })();

  return (
    <Suspense fallback={<SectionSkeleton />}>
      <AnimatePresence mode="wait">
        <motion.div
          key={section}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="h-full"
        >
          {inner}
        </motion.div>
      </AnimatePresence>
    </Suspense>
  );
}

export default function App() {
  const {
    data,
    loadData,
    restoreFromStorage,
    activeSection,
    setActiveSection,
    simulation,
    tickSimulation,
    toggleCommandPalette,
  } = useAppStore(useShallow(s => ({
    data: s.data,
    loadData: s.loadData,
    restoreFromStorage: s.restoreFromStorage,
    activeSection: s.activeSection,
    setActiveSection: s.setActiveSection,
    simulation: s.simulation,
    tickSimulation: s.tickSimulation,
    toggleCommandPalette: s.toggleCommandPalette,
  })));

  // Restore persisted state then load data on mount
  useEffect(() => {
    restoreFromStorage();
    loadData();
  }, []);

  // Simulation tick loop
  const simRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (simRef.current) clearInterval(simRef.current);
    simRef.current = setInterval(() => {
      tickSimulation();
    }, 2000); // tick every 2 seconds
    return () => { if (simRef.current) clearInterval(simRef.current); };
  }, [simulation.isRunning, simulation.speed]);

  // Global keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Command palette
      if (e.ctrlKey && e.key === 'k') {
        e.preventDefault();
        toggleCommandPalette();
        return;
      }

      // Section navigation with Ctrl+1–0
      const sectionMap: Record<string, NavSection> = {
        '1': 'dashboard', '2': 'flights', '3': 'gates',
        '4': 'passengers', '5': 'baggage', '6': 'security',
        '7': 'maintenance', '8': 'staff', '9': 'analytics', '0': 'command',
      };
      if (e.ctrlKey && sectionMap[e.key]) {
        e.preventDefault();
        setActiveSection(sectionMap[e.key]);
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  if (!data.isLoaded && !data.error) {
    return <LoadingScreen />;
  }

  if (data.error) {
    return (
      <div className="fixed inset-0 bg-background flex items-center justify-center">
        <div className="text-center space-y-4 p-8">
          <div className="text-red-400 text-4xl">⚠</div>
          <h1 className="text-xl font-bold text-slate-100">Failed to load operational data</h1>
          <p className="text-sm text-slate-500 max-w-md">{data.error}</p>
          <p className="text-xs text-slate-600">
            Ensure the CSV files are in the <code className="font-mono text-slate-400">/public/</code> directory.
          </p>
          <button
            onClick={() => loadData()}
            className="px-4 py-2 bg-blue-500/20 border border-blue-500/40 rounded text-blue-400 text-sm hover:bg-blue-500/30 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background">
      {/* Sidebar */}
      <Sidebar />

      {/* Main content */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <TopBar />

        {/* Section content */}
        <main
          className="flex-1 overflow-hidden"
          aria-label={`${activeSection} section`}
        >
          <SectionView section={activeSection} />
        </main>
      </div>

      {/* Command palette overlay */}
      <CommandPalette />
      <NotificationToast />
    </div>
  );
}
