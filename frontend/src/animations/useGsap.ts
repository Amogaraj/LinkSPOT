import { useEffect, useRef } from 'react';
import { gsap, prefersReducedMotion } from './gsapConfig';

/**
 * Runs a GSAP animation callback scoped to a container ref with automatic
 * cleanup on unmount or dependency change, respecting prefers-reduced-motion.
 */
export function useGsapContext<T extends HTMLElement = HTMLDivElement>(
  callback: (ctx: gsap.Context, element: T) => void,
  deps: React.DependencyList = []
) {
  const scopeRef = useRef<T | null>(null);

  useEffect(() => {
    const el = scopeRef.current;
    if (!el || prefersReducedMotion()) return;

    const ctx = gsap.context((self) => {
      callback(self, el);
    }, el);

    return () => {
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return scopeRef;
}
