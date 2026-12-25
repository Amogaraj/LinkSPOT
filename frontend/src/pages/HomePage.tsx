import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Compass,
  PlusCircle,
  RefreshCw,
  Search,
} from 'lucide-react';
import { fetchHomepageSections } from '@/services/api';
import type { HomepageSectionsResponse } from '@/types/website';
import { WebsiteSection } from '@/components/home/WebsiteSection';
import { WebsiteCardSkeleton } from '@/components/websites/WebsiteCardSkeleton';
import { useGsapContext } from '@/animations/useGsap';
import { animateHeroHeading } from '@/animations/presets';
import { gsap } from '@/animations/gsapConfig';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [data, setData] = useState<HomepageSectionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHomepage = async (signal?: AbortSignal) => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchHomepageSections(signal);
      setData(res);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError('Unable to load websites right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    loadHomepage(controller.signal);
    return () => controller.abort();
  }, []);

  const heroRef = useGsapContext<HTMLElement>((_ctx, el) => {
    const heading = el.querySelector<HTMLElement>('.hero-title');
    if (heading) animateHeroHeading(heading);

    gsap.fromTo(
      el.querySelectorAll('.hero-reveal'),
      { y: 16, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.55,
        stagger: 0.08,
        delay: 0.1,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      }
    );

    gsap.to(el.querySelectorAll('.hero-orb'), {
      y: -16,
      duration: 3.6,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
      stagger: 0.8,
    });
  }, []);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(trimmed ? `/explore?q=${encodeURIComponent(trimmed)}` : '/explore');
  };

  return (
    <div className="w-full">
      {/* 1. HERO SECTION */}
      <section
        ref={heroRef}
        className="relative overflow-hidden border-b border-[var(--border-subtle)]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div className="hero-orb absolute -top-28 -left-24 w-96 h-96 rounded-full bg-violet-600/15 blur-3xl" />
          <div className="hero-orb absolute top-10 right-0 w-[28rem] h-[28rem] rounded-full bg-sky-500/10 blur-3xl" />
        </div>

        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-6">
          <h1 className="hero-title text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[var(--text-primary)] leading-[1.08] max-w-4xl">
            Discover. Explore. Find Your Next Favourite Website.
          </h1>

          <p className="hero-reveal text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-2xl">
            Explore interesting online stores, discover useful platforms, and find
            websites worth visiting — all in one place.
          </p>

          <form
            onSubmit={handleHeroSearch}
            className="hero-reveal flex flex-col sm:flex-row gap-3 max-w-xl pt-1"
            role="search"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search stores, tools, categories, domains..."
                aria-label="Search websites"
                className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-3.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg shadow-md shadow-violet-500/20 hover:opacity-95 transition-opacity shrink-0"
            >
              Search
            </button>
          </form>

          <div className="hero-reveal flex flex-wrap items-center gap-3.5 pt-1">
            <Link
              to="/explore"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white accent-gradient-bg shadow-md shadow-violet-500/20 hover:opacity-95 transition-opacity"
            >
              <Compass className="w-4 h-4" />
              Explore Websites
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/submit"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              <PlusCircle className="w-4 h-4" />
              Submit Your Website
            </Link>
          </div>
        </div>
      </section>

      {/* 2. LOADING / ERROR STATE */}
      {loading && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <WebsiteCardSkeleton key={idx} viewMode="grid" />
          ))}
        </div>
      )}

      {error && !loading && (
        <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
          <p className="text-[var(--text-secondary)]">{error}</p>
          <button
            type="button"
            onClick={() => loadHomepage()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg"
          >
            <RefreshCw className="w-4 h-4" />
            Retry
          </button>
        </div>
      )}

      {/* 3. RECENTLY ADDED (Main Community Discovery Section) */}
      {data && !loading && (
        data.recently_added.length > 0 ? (
          <WebsiteSection
            id="recently-added"
            title="Recently Added"
            subtitle="Genuine approved websites submitted by the LinkSPOT community."
            websites={data.recently_added}
            viewAllHref="/explore?sort=recently_added"
          />
        ) : (
          <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center space-y-4">
            <h2 className="text-2xl font-bold text-[var(--text-primary)]">
              Recently Added
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-secondary)]">
              No approved websites have been listed yet. Be the first to submit a website
              worth discovering.
            </p>
            <div>
              <Link
                to="/submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg"
              >
                <PlusCircle className="w-4 h-4" />
                Submit a Website
              </Link>
            </div>
          </section>
        )
      )}
    </div>
  );
};
