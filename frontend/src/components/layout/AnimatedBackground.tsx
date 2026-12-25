import React from 'react';
import { useLocation } from 'react-router-dom';
import { useGsapContext } from '@/animations/useGsap';
import { gsap } from '@/animations/gsapConfig';

const PARTICLES = [
  { left: '8%', top: '16%', size: 6 },
  { left: '19%', top: '54%', size: 5 },
  { left: '31%', top: '26%', size: 7 },
  { left: '44%', top: '72%', size: 5 },
  { left: '56%', top: '18%', size: 6 },
  { left: '68%', top: '48%', size: 8 },
  { left: '79%', top: '24%', size: 5 },
  { left: '89%', top: '64%', size: 6 },
  { left: '14%', top: '82%', size: 6 },
  { left: '38%', top: '42%', size: 4 },
  { left: '62%', top: '80%', size: 5 },
  { left: '92%', top: '34%', size: 5 },
];

export const AnimatedBackground: React.FC = () => {
  const { pathname } = useLocation();

  const isSubtle =
    pathname.startsWith('/owner') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/profile');

  const bgRef = useGsapContext<HTMLDivElement>((_ctx, el) => {
    const orbs = el.querySelectorAll('.bg-orb');
    if (orbs[0]) {
      gsap.to(orbs[0], {
        x: 110,
        y: 75,
        scale: 1.16,
        duration: 7.5,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });
    }
    if (orbs[1]) {
      gsap.to(orbs[1], {
        x: -100,
        y: 85,
        scale: 0.88,
        duration: 9,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });
    }
    if (orbs[2]) {
      gsap.to(orbs[2], {
        x: 80,
        y: -85,
        scale: 1.14,
        duration: 10.5,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });
    }
    if (orbs[3]) {
      gsap.to(orbs[3], {
        x: -70,
        y: -60,
        scale: 1.1,
        duration: 8.5,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });
    }

    const shapes = el.querySelectorAll('.bg-shape');
    if (shapes.length) {
      gsap.to(shapes, {
        y: -44,
        x: 24,
        rotation: 36,
        duration: 5.2,
        stagger: 0.9,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });
    }

    const dots = el.querySelectorAll('.bg-dot');
    if (dots.length) {
      gsap.to(dots, {
        y: -44,
        x: 16,
        scale: 1.4,
        opacity: 0.9,
        duration: 3.1,
        stagger: { each: 0.25, from: 'random' },
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });
    }
  }, []);

  return (
    <div
      ref={bgRef}
      aria-hidden="true"
      className={`fixed inset-0 z-0 pointer-events-none overflow-hidden select-none transition-opacity duration-500 ${
        isSubtle ? 'opacity-65' : 'opacity-100'
      }`}
    >
      <div className="bg-orb absolute -top-32 -left-24 w-[38rem] h-[38rem] rounded-full bg-violet-600/28 dark:bg-violet-600/32 blur-3xl will-change-transform" />
      <div className="bg-orb absolute top-1/4 -right-28 w-[34rem] h-[34rem] rounded-full bg-sky-500/24 dark:bg-sky-500/26 blur-3xl will-change-transform" />
      <div className="bg-orb absolute -bottom-32 left-1/4 w-[36rem] h-[36rem] rounded-full bg-indigo-500/22 dark:bg-indigo-500/24 blur-3xl will-change-transform" />
      <div className="bg-orb absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[26rem] h-[26rem] rounded-full bg-fuchsia-500/16 dark:bg-fuchsia-500/18 blur-3xl will-change-transform" />

      <div className="bg-shape absolute top-[14%] right-[12%] w-36 h-36 rounded-3xl border-2 border-violet-500/30 bg-violet-500/5 rotate-12 will-change-transform" />
      <div className="bg-shape absolute bottom-[18%] left-[7%] w-28 h-28 rounded-full border-2 border-sky-400/30 bg-sky-400/5 will-change-transform" />
      <div className="bg-shape absolute top-[55%] right-[22%] w-20 h-20 rounded-2xl border border-indigo-400/30 rotate-45 will-change-transform" />

      {PARTICLES.map((p, idx) => (
        <span
          key={idx}
          className="bg-dot absolute rounded-full bg-violet-500/50 dark:bg-violet-300/50 shadow-sm shadow-violet-400/35 will-change-transform"
          style={{
            left: p.left,
            top: p.top,
            width: `${p.size}px`,
            height: `${p.size}px`,
            opacity: 0.45,
          }}
        />
      ))}
    </div>
  );
};
