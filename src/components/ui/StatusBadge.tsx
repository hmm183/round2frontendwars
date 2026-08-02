import { cn } from '../../lib/utils';
import type { FlightStatus, BaggageStatus, Priority, MaintenanceStatus } from '../../types';

interface StatusBadgeProps {
  status: FlightStatus | BaggageStatus | Priority | MaintenanceStatus | string;
  className?: string;
}

function getStatusClass(status: string): string {
  const s = status.toLowerCase();
  if (['scheduled', 'loaded', 'delivered', 'clear', 'low'].includes(s)) return 'badge-blue';
  if (['boarding', 'in transit', 'transferred', 'resolved'].includes(s)) return 'badge-green';
  if (['gate closing', 'delayed', 'scanning', 'secondary', 'in progress', 'medium', 'high'].includes(s)) return 'badge-amber';
  if (['cancelled', 'lost', 'critical', 'open', 'flagged'].includes(s)) return 'badge-red';
  if (['departed', 'landed', 'deferred'].includes(s)) return 'badge-gray';
  if (['taxiing'].includes(s)) return 'badge-violet';
  return 'badge-gray';
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  // Defensive check: if status is undefined or null, render a default badge
  if (!status) {
    return (
      <span className={cn('badge-gray', className)}>
        Unknown
      </span>
    );
  }
  
  return (
    <span className={cn(getStatusClass(status), className)}>
      {status}
    </span>
  );
}
