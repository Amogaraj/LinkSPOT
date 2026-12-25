import React, { useEffect, useRef } from 'react';
import { gsap, prefersReducedMotion } from '@/animations/gsapConfig';

export const ScrollProgressBar: React.FC = () => {
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (prefersReducedMotion() || !barRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        barRef.current,
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: document.documentElement,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.2,
          },
        }
      );
    });
    return () => ctx.revert();
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[3px] z-[var(--z-toast)] pointer-events-none"
    >
      <div
        ref={barRef}
        className="h-full w-full origin-left accent-gradient-bg"
        style={{ transform: 'scaleX(0)' }}
      />
    </div>
  );
};
