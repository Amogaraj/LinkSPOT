import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { gsap, prefersReducedMotion } from '@/animations/gsapConfig';

interface LogoProps {
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({ className = '' }) => {
  const iconRef = useRef<HTMLDivElement | null>(null);

  const handleMouseEnter = () => {
    if (prefersReducedMotion() || !iconRef.current) return;
    gsap.to(iconRef.current, {
      rotate: 12,
      scale: 1.08,
      duration: 0.3,
      ease: 'back.out(2)',
    });
  };

  const handleMouseLeave = () => {
    if (prefersReducedMotion() || !iconRef.current) return;
    gsap.to(iconRef.current, {
      rotate: 0,
      scale: 1,
      duration: 0.3,
      ease: 'power2.out',
    });
  };

  return (
    <Link
      to="/"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`inline-flex items-center gap-2.5 group focus:outline-none ${className}`}
      aria-label="LinkSPOT Home"
    >
      <div
        ref={iconRef}
        className="w-9 h-9 rounded-xl accent-gradient-bg flex items-center justify-center shadow-md shadow-violet-500/20 shrink-0"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"
            stroke="white"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"
            stroke="white"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <span className="font-bold text-xl tracking-tight text-[var(--text-primary)]">
        Link<span className="gradient-text">SPOT</span>
      </span>
    </Link>
  );
};
