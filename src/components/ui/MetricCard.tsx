import { type ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface MetricCardProps {
  label: string;
  value: string | number;
  subValue?: string;
  icon?: ReactNode;
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  accent?: 'blue' | 'green' | 'amber' | 'red' | 'cyan' | 'violet';
  className?: string;
  onClick?: () => void;
}

const accentClasses = {
  blue: { value: 'text-blue-400', border: 'border-blue-500/20', bg: 'bg-blue-500/5', icon: 'text-blue-400' },
  green: { value: 'text-emerald-400', border: 'border-emerald-500/20', bg: 'bg-emerald-500/5', icon: 'text-emerald-400' },
  amber: { value: 'text-amber-400', border: 'border-amber-500/20', bg: 'bg-amber-500/5', icon: 'text-amber-400' },
  red: { value: 'text-red-400', border: 'border-red-500/20', bg: 'bg-red-500/5', icon: 'text-red-400' },
  cyan: { value: 'text-cyan-400', border: 'border-cyan-500/20', bg: 'bg-cyan-500/5', icon: 'text-cyan-400' },
  violet: { value: 'text-violet-400', border: 'border-violet-500/20', bg: 'bg-violet-500/5', icon: 'text-violet-400' },
};

export function MetricCard({
  label, value, subValue, icon, trend, trendValue, accent = 'blue', className, onClick
}: MetricCardProps) {
  const colors = accentClasses[accent];

  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={onClick ? (e) => e.key === 'Enter' && onClick() : undefined}
      className={cn(
        'panel p-4 flex flex-col gap-2 transition-all duration-200',
        colors.border,
        onClick && 'cursor-pointer hover:bg-surface-2 hover:shadow-glow-blue',
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="metric-label">{label}</span>
        {icon && (
          <span className={cn('flex-shrink-0 w-8 h-8 flex items-center justify-center rounded', colors.bg, colors.icon)}>
            {icon}
          </span>
        )}
      </div>
      <div className="flex items-end justify-between gap-2">
        <span className={cn('metric-value', colors.value)}>{value}</span>
        {trend && trendValue && (
          <span className={cn(
            'text-xs font-medium',
            trend === 'up' ? 'text-emerald-400' : trend === 'down' ? 'text-red-400' : 'text-slate-400'
          )}>
            {trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→'} {trendValue}
          </span>
        )}
      </div>
      {subValue && (
        <span className="text-xs text-slate-500">{subValue}</span>
      )}
    </div>
  );
}
