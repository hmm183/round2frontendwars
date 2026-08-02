import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type {
  DataStore, FlightStatus, Alert, NavSection,
  SimulationState, AirportStats, GateStatus, IndexMaps
} from '../types';
import { loadAllData } from '../lib/csvLoader';
import { generateId, average } from '../lib/utils';
import { buildIndexMaps } from '../lib/indexMaps';
import { readStorage, writeStorage, readSession, STORAGE_KEYS, SESSION_KEYS } from '../lib/localStorage';

// ============================================================
// Module-level refs for Map-based data (NOT in Zustand state)
// These avoid the useSyncExternalStore infinite loop caused by
// Map objects never being reference-equal between renders.
// ============================================================

let _indexMaps: IndexMaps = {
  flightPassengers: new Map(),
  flightBaggage: new Map(),
  flightGateEvents: new Map(),
  passengerSecurity: new Map(),
  passengerRetail: new Map(),
  aircraftMaintenance: new Map(),
  gateActiveFlights: new Map(),
};
let _securityWaitOverlay: Map<string, number> = new Map();

/** Synchronous getter — call from components, never subscribe to it */
export function getIndexMaps(): IndexMaps { return _indexMaps; }
export function getSecurityOverlay(): Map<string, number> { return _securityWaitOverlay; }

// ============================================================
// Simulation helpers
// ============================================================

function computeHealthScore(stats: Omit<AirportStats, 'healthScore'>): number {
  let score = 100;
  const delayRatio = stats.totalFlights > 0 ? stats.delayedFlights / stats.totalFlights : 0;
  score -= delayRatio * 30;
  if (stats.securityLoad > 20) score -= 10;
  if (stats.securityLoad > 35) score -= 15;
  if (stats.maintenanceIncidents > 5) score -= 10;
  if (stats.criticalAlerts > 3) score -= 15;
  const gateUtil = stats.gatesTotal > 0 ? stats.gatesOccupied / stats.gatesTotal : 0;
  if (gateUtil > 0.95) score -= 5;
  return Math.round(Math.max(0, Math.min(100, score)));
}

function computeStats(data: DataStore): AirportStats {
  const { flights, security, staffShifts, maintenance } = data;

  const active = flights.filter(f => ['Boarding', 'Gate Closing', 'Taxiing', 'Scheduled'].includes(f.status)).length;
  const delayed = flights.filter(f => f.status === 'Delayed' || f.delay_minutes > 15).length;
  const boarding = flights.filter(f => f.status === 'Boarding' || f.status === 'Gate Closing').length;
  const departed = flights.filter(f => f.status === 'Departed').length;
  const cancelled = flights.filter(f => f.status === 'Cancelled').length;
  const totalPax = flights.reduce((sum, f) => sum + (Number(f.passengers_count) || 0), 0);
  const boardedPax = flights
    .filter(f => f.status === 'Departed' || f.status === 'Boarding')
    .reduce((sum, f) => sum + (Number(f.passengers_count) || 0), 0);

  const gates = new Set(flights.filter(f => f.gate).map(f => f.gate));
  const occupiedGates = new Set(flights.filter(f =>
    ['Boarding', 'Gate Closing', 'Scheduled'].includes(f.status) && f.gate
  ).map(f => f.gate));

  const secWaits = security.map(s => Number(s.wait_minutes) || 0);
  const avgWait = secWaits.length > 0 ? average(secWaits) : 0;

  const now = new Date();
  const activeStaff = staffShifts.filter(s => {
    const start = new Date(s.shift_start);
    const end = new Date(s.shift_end);
    return start <= now && end >= now;
  }).length;

  const openMaint = maintenance.filter(m => m.status === 'Open' || m.status === 'In Progress').length;
  const critAlerts = maintenance.filter(m => m.priority === 'Critical' && m.status !== 'Resolved').length
    + flights.filter(f => f.status === 'Cancelled').length;

  const base: Omit<AirportStats, 'healthScore'> = {
    totalFlights: flights.length,
    activeFlights: active,
    delayedFlights: delayed,
    boardingFlights: boarding,
    departedFlights: departed,
    cancelledFlights: cancelled,
    totalPassengers: totalPax,
    boardedPassengers: boardedPax,
    gatesOccupied: occupiedGates.size,
    gatesTotal: gates.size || 20,
    securityLoad: Math.round(avgWait),
    staffOnDuty: activeStaff || staffShifts.length,
    maintenanceIncidents: openMaint,
    criticalAlerts: critAlerts,
  };

  return { ...base, healthScore: computeHealthScore(base) };
}

function computeGateStatuses(data: DataStore): GateStatus[] {
  const { flights, gateEvents } = data;
  const gateMap = new Map<string, GateStatus>();

  // Initialize from gateEvents
  const allGates = new Set([
    ...flights.map(f => f.gate).filter(Boolean),
    ...gateEvents.map(e => e.gate).filter(Boolean),
  ]);

  allGates.forEach(gate => {
    gateMap.set(gate, { gate, status: 'Available' });
  });

  // Assign flights to gates
  flights.forEach(flight => {
    if (!flight.gate) return;
    const gs = gateMap.get(flight.gate) || { gate: flight.gate, status: 'Available' as const };
    if (['Boarding', 'Gate Closing', 'Scheduled'].includes(flight.status)) {
      gs.status = flight.status === 'Boarding' || flight.status === 'Gate Closing' ? 'Boarding' : 'Occupied';
      gs.flight = flight;
    }
    gateMap.set(flight.gate, gs);
  });

  // Apply maintenance/cleaning from events
  gateEvents.forEach(evt => {
    if (!evt.gate) return;
    const gs = gateMap.get(evt.gate) || { gate: evt.gate, status: 'Available' as const };
    if (evt.event_type === 'Maintenance') gs.status = 'Maintenance';
    else if (evt.event_type === 'Cleaning') gs.status = 'Cleaning';
    gateMap.set(evt.gate, gs);
  });

  return Array.from(gateMap.values()).sort((a, b) => (a?.gate ?? '').localeCompare(b?.gate ?? ''));
}

// ============================================================
// Store interface
// ============================================================

interface AppState {
  // Data
  data: DataStore;
  stats: AirportStats;
  gateStatuses: GateStatus[];

  // Navigation
  activeSection: NavSection;
  selectedFlightId: string | null;

  // Alerts
  alerts: Alert[];

  // Pinned flights & recent searches (persisted to localStorage)
  pinnedFlightIds: string[];       // max 5
  recentSearches: string[];        // max 10

  // Toast notification queue
  notificationQueue: Alert[];

  // Simulation
  simulation: SimulationState;

  // UI
  commandPaletteOpen: boolean;
  sidebarCollapsed: boolean;

  // Actions
  loadData: () => Promise<void>;
  setActiveSection: (section: NavSection) => void;
  setSelectedFlight: (id: string | null) => void;
  acknowledgeAlert: (id: string) => void;
  dismissAlert: (id: string) => void;
  addAlert: (alert: Omit<Alert, 'id' | 'timestamp' | 'acknowledged'>) => void;
  toggleSimulation: () => void;
  setSimulationSpeed: (speed: 1 | 2 | 5 | 10) => void;
  tickSimulation: () => void;
  toggleCommandPalette: () => void;
  toggleSidebar: () => void;
  pinFlight: (id: string) => void;
  unpinFlight: (id: string) => void;
  pushNotification: (alert: Alert) => void;
  dismissNotification: () => void;
  setRecentSearch: (q: string) => void;
  restoreFromStorage: () => void;
}

// ============================================================
// Store
// ============================================================

export const useAppStore = create<AppState>()(
  subscribeWithSelector((set, get) => ({
    data: {
      flights: [], gateEvents: [], baggage: [], passengers: [],
      security: [], maintenance: [], staffShifts: [], retail: [],
      isLoaded: false, error: null,
    },
    stats: {
      totalFlights: 0, activeFlights: 0, delayedFlights: 0,
      boardingFlights: 0, departedFlights: 0, cancelledFlights: 0,
      totalPassengers: 0, boardedPassengers: 0, gatesOccupied: 0,
      gatesTotal: 20, securityLoad: 0, staffOnDuty: 0,
      maintenanceIncidents: 0, criticalAlerts: 0, healthScore: 100,
    },
    gateStatuses: [],
    activeSection: 'dashboard',
    selectedFlightId: null,
    alerts: [],
    pinnedFlightIds: [],
    recentSearches: [],
    notificationQueue: [],
    simulation: {
      tick: 0,
      simulatedTime: new Date(),
      isRunning: true,
      speed: 1,
    },
    commandPaletteOpen: false,
    sidebarCollapsed: false,

    loadData: async () => {
      try {
        const rawData = await loadAllData();
        _indexMaps = buildIndexMaps(
          rawData.flights,
          rawData.baggage,
          rawData.passengers,
          rawData.gateEvents,
          rawData.security,
          rawData.retail,
          rawData.maintenance
        );
        _securityWaitOverlay = new Map<string, number>();
        const data: DataStore = {
          ...rawData,
          isLoaded: true,
          error: null,
        };
        const stats = computeStats(data);
        const gateStatuses = computeGateStatuses(data);

        // Generate initial alerts
        const alerts: Alert[] = [];
        rawData.flights.filter(f => f.status === 'Cancelled').forEach(f => {
          alerts.push({
            id: generateId(),
            type: 'critical',
            title: `Flight Cancelled: ${f.flight_id}`,
            message: `${f.airline} flight ${f.flight_id} to ${f.destination} has been cancelled`,
            timestamp: new Date(),
            category: 'flight',
            flightId: f.flight_id,
            acknowledged: false,
          });
        });
        rawData.maintenance.filter(m => m.priority === 'Critical' && m.status !== 'Resolved').forEach(m => {
          alerts.push({
            id: generateId(),
            type: 'critical',
            title: `Critical Maintenance: ${m.aircraft_id}`,
            message: `${m.issue_type} on aircraft ${m.aircraft_id} — requires immediate attention`,
            timestamp: new Date(),
            category: 'maintenance',
            acknowledged: false,
          });
        });
        rawData.flights.filter(f => f.delay_minutes > 30).slice(0, 5).forEach(f => {
          alerts.push({
            id: generateId(),
            type: 'warning',
            title: `Significant Delay: ${f.flight_id}`,
            message: `${f.flight_id} delayed ${f.delay_minutes} minutes — gate ${f.gate}`,
            timestamp: new Date(),
            category: 'flight',
            flightId: f.flight_id,
            acknowledged: false,
          });
        });

        set({ data, stats, gateStatuses, alerts });
      } catch (err) {
        set(s => ({
          data: { ...s.data, isLoaded: false, error: String(err) }
        }));
      }
    },

    setActiveSection: (section) => set({ activeSection: section }),
    setSelectedFlight: (id) => set({ selectedFlightId: id }),

    acknowledgeAlert: (id) => set(s => {
      const updated = s.alerts.map(a => a.id === id ? { ...a, acknowledged: true } : a);
      const acknowledgedIds = updated.filter(a => a.acknowledged).map(a => a.id);
      try { sessionStorage.setItem(SESSION_KEYS.ACKNOWLEDGED_ALERTS, JSON.stringify(acknowledgedIds)); } catch {}
      return { alerts: updated };
    }),

    dismissAlert: (id) => set(s => ({
      alerts: s.alerts.filter(a => a.id !== id)
    })),

    addAlert: (alert) => set(s => ({
      alerts: [
        { ...alert, id: generateId(), timestamp: new Date(), acknowledged: false },
        ...s.alerts,
      ].slice(0, 100),
    })),

    toggleSimulation: () => set(s => ({
      simulation: { ...s.simulation, isRunning: !s.simulation.isRunning }
    })),

    setSimulationSpeed: (speed) => set(s => ({
      simulation: { ...s.simulation, speed }
    })),

    tickSimulation: () => {
      const state = get();
      if (!state.simulation.isRunning || !state.data.isLoaded) return;

      const tick = state.simulation.tick + 1;
      const simulatedTime = new Date(state.simulation.simulatedTime.getTime() + 60000 * state.simulation.speed);

      // Occasionally progress flight statuses (tick % 30)
      let flights = [...state.data.flights];
      if (tick % 30 === 0) {
        flights = flights.map(f => {
          if (f.status === 'Scheduled' && Math.random() < 0.05) {
            return { ...f, status: 'Boarding' as FlightStatus };
          }
          if (f.status === 'Boarding' && Math.random() < 0.08) {
            return { ...f, status: 'Gate Closing' as FlightStatus };
          }
          if (f.status === 'Gate Closing' && Math.random() < 0.15) {
            return { ...f, status: 'Taxiing' as FlightStatus };
          }
          if (f.status === 'Taxiing' && Math.random() < 0.2) {
            return { ...f, status: 'Departed' as FlightStatus };
          }
          return f;
        });
      }

      // Add random operational alerts occasionally
      const newAlerts = [...state.alerts];
      if (tick % 45 === 0 && flights.length > 0) {
        const f = flights[Math.floor(Math.random() * flights.length)];
        if (f.status === 'Boarding') {
          newAlerts.unshift({
            id: generateId(),
            type: 'info',
            title: `Boarding Update: ${f.flight_id}`,
            message: `${f.flight_id} boarding — gate ${f.gate} — ${f.passengers_count} passengers`,
            timestamp: new Date(),
            category: 'flight',
            flightId: f.flight_id,
            acknowledged: false,
          });
        }
      }

      // ── Task 4.1: Baggage Scanning → Loaded (tick % 60) ──────────────────────
      let baggage = [...state.data.baggage];
      if (tick % 60 === 0) {
        baggage = baggage.map(b => {
          if (b.status === 'Scanning' && Math.random() < 0.1) {
            return { ...b, status: 'Loaded' as typeof b.status };
          }
          return b;
        });
      }

      // ── Task 4.2: Maintenance In Progress → Resolved (tick % 90) ─────────────
      let maintenance = [...state.data.maintenance];
      if (tick % 90 === 0) {
        const inProgress = maintenance.filter(m => m.status === 'In Progress');
        if (inProgress.length > 0) {
          const candidate = inProgress[Math.floor(Math.random() * inProgress.length)];
          if (Math.random() < 0.2) {
            maintenance = maintenance.map(m =>
              m.log_id === candidate.log_id
                ? { ...m, status: 'Resolved' as typeof m.status }
                : m
            );
            newAlerts.unshift({
              id: generateId(),
              type: 'success',
              title: `Maintenance Resolved: ${candidate.aircraft_id}`,
              message: `${candidate.issue_type} on ${candidate.aircraft_id} has been resolved`,
              timestamp: new Date(),
              category: 'maintenance',
              acknowledged: false,
            });
          }
        }
      }

      // ── Task 4.3: Security wait overlay fluctuation (every tick) ─────────────
      const checkpoints = new Set(state.data.security.map(s => s.checkpoint).filter(Boolean));
      const newOverlay = new Map<string, number>(_securityWaitOverlay);
      checkpoints.forEach(cp => {
        const current = newOverlay.get(cp) ?? 0;
        const delta = (Math.random() * 10) - 5; // random in [-5, +5]
        newOverlay.set(cp, Math.max(0, current + delta));
      });

      // ── Task 4.4: Gate conflict detection ────────────────────────────────────
      const TERMINAL = new Set(['Departed', 'Cancelled', 'Landed']);
      const gateFlightCount = new Map<string, number>();
      flights.forEach(f => {
        if (!f.gate || TERMINAL.has(f.status)) return;
        gateFlightCount.set(f.gate, (gateFlightCount.get(f.gate) ?? 0) + 1);
      });
      // Add one conflict alert per gate that has 2+ active flights (deduplicate by gate)
      const existingConflictGates = new Set(
        newAlerts
          .filter(a => a.title.startsWith('Gate Conflict:'))
          .map(a => a.title.replace('Gate Conflict: ', ''))
      );
      gateFlightCount.forEach((count, gate) => {
        if (count >= 2 && !existingConflictGates.has(gate)) {
          newAlerts.unshift({
            id: generateId(),
            type: 'warning',
            title: `Gate Conflict: ${gate}`,
            message: `Gate ${gate} has ${count} active flights assigned simultaneously`,
            timestamp: new Date(),
            category: 'gate',
            acknowledged: false,
          });
        }
      });

      const updatedData = {
        ...state.data,
        flights,
        baggage,
        maintenance,
      };

      // Rebuild index maps and store in ref (no Zustand update for maps)
      _indexMaps = buildIndexMaps(
        updatedData.flights,
        updatedData.baggage,
        updatedData.passengers,
        updatedData.gateEvents,
        updatedData.security,
        updatedData.retail,
        updatedData.maintenance
      );

      // Security overlay also stored in ref only
      _securityWaitOverlay = newOverlay;

      const stats = computeStats(updatedData);
      const gateStatuses = computeGateStatuses(updatedData);

      set({
        simulation: { ...state.simulation, tick, simulatedTime },
        data: updatedData,
        stats,
        gateStatuses,
        alerts: newAlerts.slice(0, 100),
      });
    },

    toggleCommandPalette: () => set(s => ({
      commandPaletteOpen: !s.commandPaletteOpen
    })),

    toggleSidebar: () => set(s => ({
      sidebarCollapsed: !s.sidebarCollapsed
    })),

    pinFlight: (id) => set(s => {
      if (s.pinnedFlightIds.includes(id)) return s;
      const pinnedFlightIds = [...s.pinnedFlightIds, id].slice(0, 5);
      writeStorage(STORAGE_KEYS.PINNED_FLIGHTS, pinnedFlightIds);
      return { pinnedFlightIds };
    }),

    unpinFlight: (id) => set(s => {
      const pinnedFlightIds = s.pinnedFlightIds.filter(p => p !== id);
      writeStorage(STORAGE_KEYS.PINNED_FLIGHTS, pinnedFlightIds);
      return { pinnedFlightIds };
    }),

    pushNotification: (alert) => set(s => ({
      notificationQueue: [...s.notificationQueue, alert],
    })),

    dismissNotification: () => set(s => ({
      notificationQueue: s.notificationQueue.slice(1),
    })),

    setRecentSearch: (q) => set(s => {
      const recentSearches = [q, ...s.recentSearches.filter(r => r !== q)].slice(0, 10);
      writeStorage(STORAGE_KEYS.RECENT_SEARCHES, recentSearches);
      return { recentSearches };
    }),

    restoreFromStorage: () => {
      const speed = readStorage<1 | 2 | 5 | 10>(STORAGE_KEYS.SIM_SPEED, 1);
      const sidebarCollapsed = readStorage<boolean>(STORAGE_KEYS.SIDEBAR_COLLAPSED, false);
      const pinnedFlightIds = readStorage<string[]>(STORAGE_KEYS.PINNED_FLIGHTS, []);
      const activeSection = readStorage<NavSection>(STORAGE_KEYS.LAST_SECTION, 'dashboard');
      const recentSearches = readStorage<string[]>(STORAGE_KEYS.RECENT_SEARCHES, []);
      const acknowledgedIds = new Set(
        readSession<string[]>(SESSION_KEYS.ACKNOWLEDGED_ALERTS, [])
      );
      set(s => ({
        simulation: { ...s.simulation, speed },
        sidebarCollapsed,
        pinnedFlightIds,
        activeSection,
        recentSearches,
        alerts: s.alerts.map(a =>
          acknowledgedIds.has(a.id) ? { ...a, acknowledged: true } : a
        ),
      }));
    },
  }))
);

// ============================================================
// localStorage write-subscribers (fire after store creation)
// ============================================================

// Persist simulation speed
useAppStore.subscribe(
  s => s.simulation.speed,
  speed => writeStorage(STORAGE_KEYS.SIM_SPEED, speed)
);

// Persist sidebar collapsed state
useAppStore.subscribe(
  s => s.sidebarCollapsed,
  collapsed => writeStorage(STORAGE_KEYS.SIDEBAR_COLLAPSED, collapsed)
);

// Persist pinned flights (already written on action, but subscribe as backup)
useAppStore.subscribe(
  s => s.pinnedFlightIds,
  ids => writeStorage(STORAGE_KEYS.PINNED_FLIGHTS, ids)
);

// Persist last active section
useAppStore.subscribe(
  s => s.activeSection,
  section => writeStorage(STORAGE_KEYS.LAST_SECTION, section)
);

// Persist recent searches
useAppStore.subscribe(
  s => s.recentSearches,
  searches => writeStorage(STORAGE_KEYS.RECENT_SEARCHES, searches)
);
