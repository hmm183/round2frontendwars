interface ProgressBarProps {
  value: number;        // 0–100
  color?: string;       // Tailwind bg-* class, default 'bg-blue-500'
  height?: string;      // Tailwind h-* class, default 'h-1.5'
  label?: string;
  showPercent?: boolean;
  className?: string;
}

export function ProgressBar({
  value,
  color = 'bg-blue-500',
  height = 'h-1.5',
  label,
  showPercent = false,
  className = '',
}: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, value));

  return (
    <div className={`space-y-1 ${className}`}>
      {(label || showPercent) && (
        <div className="flex justify-between items-center">
          {label && <span className="text-xs text-slate-400">{label}</span>}
          {showPercent && (
            <span className="text-xs text-slate-400 tabular-nums">
              {Math.round(clamped)}%
            </span>
          )}
        </div>
      )}
      <div
        className={`w-full ${height} bg-surface-3 rounded-full overflow-hidden`}
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? 'Progress'}
      >
        <div
          className={`${height} ${color} rounded-full transition-all duration-500 ease-out`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
