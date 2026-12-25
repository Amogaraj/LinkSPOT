import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { WebsiteCardData } from '@/types/website';
import { WebsiteCard } from '@/components/websites/WebsiteCard';
import { useGsapContext } from '@/animations/useGsap';
import { animateStaggerCards } from '@/animations/presets';

interface WebsiteSectionProps {
  title: string;
  subtitle: string;
  websites: WebsiteCardData[];
  viewAllHref: string;
  id?: string;
}

export const WebsiteSection: React.FC<WebsiteSectionProps> = ({
  title,
  subtitle,
  websites,
  viewAllHref,
  id,
}) => {
  const sectionRef = useGsapContext<HTMLElement>(
    (_ctx, el) => {
      const cards = el.querySelectorAll('.website-card');
      if (cards.length) {
        animateStaggerCards(cards, el);
      }
    },
    [websites.length]
  );

  if (!websites.length) return null;

  return (
    <section
      id={id}
      ref={sectionRef}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            {title}
          </h2>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] mt-1">
            {subtitle}
          </p>
        </div>

        <Link
          to={viewAllHref}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-primary)] hover:opacity-80 transition-opacity shrink-0"
        >
          <span>View all</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {websites.map((site) => (
          <WebsiteCard key={`${id}-${site.id}`} website={site} viewMode="grid" />
        ))}
      </div>
    </section>
  );
};
