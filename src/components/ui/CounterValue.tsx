import { useEffect, useRef, useState } from 'react';

interface CounterValueProps {
  value: number;
  duration?: number;     // ms, default 600
  className?: string;
  format?: (n: number) => string;
}

export function CounterValue({
  value,
  duration = 600,
  className = '',
  format = n => n.toLocaleString(),
}: CounterValueProps) {
  const [displayed, setDisplayed] = useState(value);
  const prevRef = useRef(value);
  const rafRef = useRef<number | null>(null);

  // Check for reduced motion preference
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    const from = prevRef.current;
    const to = value;

    if (prefersReducedMotion || Math.abs(to - from) <= 1) {
      setDisplayed(to);
      prevRef.current = to;
      return;
    }

    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(from + (to - from) * eased);
      setDisplayed(current);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        prevRef.current = to;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [value, duration, prefersReducedMotion]);

  return (
    <span
      className={`tabular-nums ${className}`}
      style={{ willChange: 'transform' }}
      aria-label={`${format(value)}`}
    >
      {format(displayed)}
    </span>
  );
}
