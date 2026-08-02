// ============================================================
// localStorage helpers — Airport Operations Control Center
// ============================================================

// Key constants
export const STORAGE_KEYS = {
  SIM_SPEED: 'aocc_simSpeed',
  SIDEBAR_COLLAPSED: 'aocc_sidebarCollapsed',
  PINNED_FLIGHTS: 'aocc_pinnedFlights',
  LAST_SECTION: 'aocc_lastSection',
  RECENT_SEARCHES: 'aocc_recentSearches',
} as const;

// sessionStorage key
export const SESSION_KEYS = {
  ACKNOWLEDGED_ALERTS: 'aocc_acknowledgedAlerts',
} as const;

/**
 * Read a value from localStorage. Returns `fallback` if the key is missing,
 * the value is not valid JSON, or any other error occurs.
 */
export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Write a value to localStorage as JSON. Silently catches QuotaExceededError
 * and any other storage errors.
 */
export function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // QuotaExceededError or other storage errors — fail silently
  }
}

/**
 * Read a value from sessionStorage. Returns `fallback` on any error.
 */
export function readSession<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Write a value to sessionStorage as JSON. Silently catches errors.
 */
export function writeSession<T>(key: string, value: T): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Fail silently
  }
}
