import { useEffect, useRef, useState } from 'react';

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Smooth cubic ease-out number counter adapted from MyUIGalery.
 * Snaps to exact target value on completion and respects reduced-motion.
 */
export function useTween(value: number, ms = 420, stepSize = 500): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);

  useEffect(() => {
    const start = from.current;
    if (start === value || prefersReducedMotion()) {
      from.current = value;
      setShown(value);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const progress = Math.min(1, (now - t0) / ms);
      const raw = start + (value - start) * (1 - (1 - progress) ** 3);
      const next =
        progress === 1
          ? value
          : stepSize > 1
            ? Math.round(raw / stepSize) * stepSize
            : Math.round(raw);
      from.current = next;
      setShown(next);
      if (progress < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms, stepSize]);

  return shown;
}

/**
 * Tactile horizontal shake feedback adapted from MyUIGalery Login form.
 */
export function shakeElement(element: HTMLElement | null | undefined): void {
  if (!element || prefersReducedMotion()) return;
  element.animate?.(
    [
      { transform: 'translateX(0)' },
      { transform: 'translateX(-8px)' },
      { transform: 'translateX(7px)' },
      { transform: 'translateX(-4px)' },
      { transform: 'translateX(3px)' },
      { transform: 'translateX(0)' },
    ],
    { duration: 380, easing: 'ease-out' },
  );
}
