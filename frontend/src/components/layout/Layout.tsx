import React, { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { ScrollProgressBar } from './ScrollProgressBar';
import { AnimatedBackground } from './AnimatedBackground';
import { animatePageEnter, refreshScrollTriggers } from '@/animations/presets';

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const mainRef = useRef<HTMLElement | null>(null);
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
    refreshScrollTriggers();
    if (mainRef.current) {
      const tl = animatePageEnter(mainRef.current);
      return () => {
        tl?.kill();
      };
    }
  }, [pathname]);

  return (
    <div className="relative min-h-screen flex flex-col bg-[var(--bg-primary)] text-[var(--text-primary)]">
      <AnimatedBackground />
      <ScrollProgressBar />
      <Navbar />
      <main ref={mainRef} className="relative z-10 flex-1 w-full">
        {children}
      </main>
      <div className="relative z-10">
        <Footer />
      </div>
    </div>
  );
};
