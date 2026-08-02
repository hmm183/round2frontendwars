import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../store';
import type { NavSection } from '../../types';
import { cn } from '../../lib/utils';
import {
  LayoutDashboard, Plane, DoorOpen, Users, Package,
  Shield, Wrench, UserCheck, BarChart3, Terminal,
  ChevronLeft, ChevronRight, Bell
} from 'lucide-react';

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ReactNode;
  alertCount?: number;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Global Ops', icon: <LayoutDashboard size={16} /> },
  { id: 'flights', label: 'Flight Ops', icon: <Plane size={16} /> },
  { id: 'gates', label: 'Gate Ops', icon: <DoorOpen size={16} /> },
  { id: 'passengers', label: 'Passengers', icon: <Users size={16} /> },
  { id: 'baggage', label: 'Baggage', icon: <Package size={16} /> },
  { id: 'security', label: 'Security', icon: <Shield size={16} /> },
  { id: 'maintenance', label: 'Maintenance', icon: <Wrench size={16} /> },
  { id: 'staff', label: 'Staff Ops', icon: <UserCheck size={16} /> },
  { id: 'analytics', label: 'Analytics', icon: <BarChart3 size={16} /> },
  { id: 'command', label: 'Command', icon: <Terminal size={16} /> },
];

export function Sidebar() {
  const { activeSection, setActiveSection, sidebarCollapsed, toggleSidebar, alerts, stats } = useAppStore(useShallow(s => ({
    activeSection: s.activeSection,
    setActiveSection: s.setActiveSection,
    sidebarCollapsed: s.sidebarCollapsed,
    toggleSidebar: s.toggleSidebar,
    alerts: s.alerts,
    stats: s.stats,
  })));

  const unacknowledgedAlerts = alerts.filter(a => !a.acknowledged).length;
  const criticalAlerts = alerts.filter(a => a.type === 'critical' && !a.acknowledged).length;

  const getAlertCount = (id: NavSection): number | undefined => {
    if (id === 'maintenance') return stats.maintenanceIncidents || undefined;
    if (id === 'flights') return stats.delayedFlights || undefined;
    if (id === 'security' && stats.securityLoad > 20) return 1;
    return undefined;
  };

  return (
    <>
      {/* Mobile backdrop — visible on small screens when sidebar is open */}
      {!sidebarCollapsed && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={toggleSidebar}
          aria-hidden="true"
        />
      )}

      <nav
        className={cn(
          'flex flex-col border-r border-border bg-surface transition-all duration-300 h-screen',
          // On mobile: fixed overlay; on lg+: relative in flow
          'fixed lg:relative inset-y-0 left-0 z-40 lg:z-auto',
          // Slide in/out on mobile; width collapse on desktop
          sidebarCollapsed
            ? '-translate-x-full lg:translate-x-0 lg:w-14'
            : 'translate-x-0 w-52'
        )}
        aria-label="Main navigation"
      >
      {/* Logo */}
      <div className={cn(
        'flex items-center border-b border-border h-14 flex-shrink-0',
        sidebarCollapsed ? 'justify-center px-0' : 'px-4 gap-3'
      )}>
        <div className="w-7 h-7 rounded-md bg-blue-500/20 border border-blue-500/40 flex items-center justify-center flex-shrink-0">
          <span className="text-blue-400 text-xs font-bold">✈</span>
        </div>
        {!sidebarCollapsed && (
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-100 truncate">AOCC</div>
            <div className="text-xxs text-slate-500 truncate">Operations Center</div>
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto py-2 no-scrollbar">
        {NAV_ITEMS.map((item, index) => {
          const alertCount = getAlertCount(item.id);
          const isActive = activeSection === item.id;

          return (
            <button
              key={index}
              onClick={() => setActiveSection(item.id)}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'w-full flex items-center gap-2 transition-all duration-150 text-left relative',
                sidebarCollapsed ? 'justify-center px-0 py-3' : 'px-3 py-2',
                isActive
                  ? 'bg-blue-500/10 text-blue-400 border-r-2 border-blue-400'
                  : 'text-slate-400 hover:bg-surface-2 hover:text-slate-200 border-r-2 border-transparent'
              )}
            >
              <span className="flex-shrink-0">{item.icon}</span>
              {!sidebarCollapsed && (
                <span className="text-xs font-medium truncate">{item.label}</span>
              )}
              {alertCount && (
                <span className={cn(
                  'flex-shrink-0 text-xxs font-bold rounded-full flex items-center justify-center',
                  sidebarCollapsed ? 'absolute top-1 right-1 w-3.5 h-3.5' : 'ml-auto w-4 h-4',
                  alertCount >= 3 ? 'bg-red-500 text-white' : 'bg-amber-500 text-black'
                )}>
                  {alertCount > 9 ? '9+' : alertCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom bar */}
      <div className="border-t border-border p-2 flex flex-col gap-1 flex-shrink-0">
        {/* Alerts button */}
        <button
          onClick={() => setActiveSection('dashboard')}
          aria-label={`${unacknowledgedAlerts} alerts`}
          className={cn(
            'flex items-center gap-2 w-full rounded py-2 transition-colors',
            sidebarCollapsed ? 'justify-center px-0' : 'px-3',
            criticalAlerts > 0 ? 'text-red-400 hover:bg-red-500/10' : 'text-slate-500 hover:bg-surface-2'
          )}
        >
          <Bell size={14} />
          {!sidebarCollapsed && (
            <span className="text-xs flex-1">Alerts</span>
          )}
          {unacknowledgedAlerts > 0 && (
            <span className={cn(
              'text-xxs font-bold rounded-full flex items-center justify-center',
              sidebarCollapsed ? 'absolute' : '',
              criticalAlerts > 0 ? 'bg-red-500 text-white' : 'bg-amber-500 text-black',
              'w-4 h-4'
            )}>
              {unacknowledgedAlerts > 9 ? '9+' : unacknowledgedAlerts}
            </span>
          )}
        </button>

        {/* Collapse toggle */}
        <button
          onClick={toggleSidebar}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={cn(
            'flex items-center gap-2 w-full rounded py-2 text-slate-500 hover:bg-surface-2 hover:text-slate-300 transition-colors',
            sidebarCollapsed ? 'justify-center px-0' : 'px-3'
          )}
        >
          {sidebarCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          {!sidebarCollapsed && <span className="text-xs">Collapse</span>}
        </button>
      </div>
    </nav>
    </>
  );
}
