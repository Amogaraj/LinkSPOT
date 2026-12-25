import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Globe, ShieldCheck, Sparkles, Star } from 'lucide-react';
import { useGsapContext } from '@/animations/useGsap';
import { animateHeroHeading, animateStaggerCards } from '@/animations/presets';

export const HomePlaceholder: React.FC = () => {
  const containerRef = useGsapContext<HTMLDivElement>((_ctx, el) => {
    const heading = el.querySelector<HTMLElement>('.hero-heading');
    if (heading) animateHeroHeading(heading);

    const cards = el.querySelectorAll('.foundation-card');
    if (cards.length) animateStaggerCards(cards);
  }, []);

  return (
    <div ref={containerRef} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
      <div className="max-w-3xl space-y-6">
        <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium bg-violet-500/10 text-[var(--accent-primary)] border border-violet-500/20">
          <Sparkles className="w-3.5 h-3.5" />
          Phase 1 Foundation Active — GSAP 3.15.1 + Design System
        </span>

        <h1 className="hero-heading text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[var(--text-primary)] leading-[1.08]">
          Discover. Explore. Find Your Next Favourite Website.
        </h1>

        <p className="text-lg text-[var(--text-secondary)] leading-relaxed">
          Explore interesting online stores, discover useful platforms, and find websites worth
          visiting — all in one place.
        </p>

        <div className="flex flex-wrap items-center gap-4 pt-2">
          <Link
            to="/explore"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-white accent-gradient-bg shadow-lg shadow-violet-500/20 hover:opacity-95 transition-opacity"
          >
            <Compass className="w-4 h-4" />
            Explore Websites
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/submit"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          >
            Submit Your Website
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-16">
        {[
          {
            icon: Globe,
            title: 'Curated Discovery',
            desc: 'Browse approved online stores, tools, and platforms organized by category and region.',
          },
          {
            icon: Star,
            title: 'Community Ratings',
            desc: 'Genuine 1–5 star ratings and verified user reviews calculated dynamically.',
          },
          {
            icon: ShieldCheck,
            title: 'Safe Redirection',
            desc: 'Every external visit passes through LinkSpot’s secure redirect confirmation.',
          },
        ].map((item) => (
          <div
            key={item.title}
            className="foundation-card surface-card rounded-2xl p-6 space-y-3 hover:border-[var(--accent-primary)] transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-violet-500/10 text-[var(--accent-primary)] flex items-center justify-center">
              <item.icon className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">{item.title}</h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{item.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
