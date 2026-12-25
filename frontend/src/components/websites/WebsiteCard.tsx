import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BadgeCheck,
  Bookmark,
  Calendar,
  ExternalLink,
  Globe2,
  Star,
} from 'lucide-react';
import type { WebsiteCardData } from '@/types/website';
import { useAuth } from '@/context/AuthContext';
import { toggleBookmark } from '@/services/authApi';
import { WebsiteLogo } from './WebsiteLogo';
import { gsap, prefersReducedMotion } from '@/animations/gsapConfig';

interface WebsiteCardProps {
  website: WebsiteCardData;
  viewMode?: 'grid' | 'list';
}

export const WebsiteCard: React.FC<WebsiteCardProps> = ({
  website,
  viewMode = 'grid',
}) => {
  const cardRef = useRef<HTMLElement | null>(null);
  const { user } = useAuth();
  const navigate = useNavigate();
  const [saved, setSaved] = useState(false);

  const handleBookmarkClick = async () => {
    if (!user) {
      navigate('/signin');
      return;
    }
    try {
      const res = await toggleBookmark(website.slug);
      setSaved(res.bookmarked);
    } catch {
      // ignore transient error
    }
  };

  const handleHover = (entering: boolean) => {
    if (prefersReducedMotion() || !cardRef.current) return;
    gsap.to(cardRef.current, {
      y: entering ? -4 : 0,
      duration: 0.25,
      ease: 'power2.out',
    });
  };

  const formattedDate = new Date(
    website.approved_at || website.created_at
  ).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const isList = viewMode === 'list';

  return (
    <article
      ref={cardRef}
      onMouseEnter={() => handleHover(true)}
      onMouseLeave={() => handleHover(false)}
      className={`website-card group surface-card rounded-2xl p-5 transition-colors hover:border-[var(--accent-primary)] flex ${
        isList
          ? 'flex-col md:flex-row md:items-center justify-between gap-5'
          : 'flex-col justify-between gap-4 h-full'
      }`}
    >
      <div className={`flex flex-col ${isList ? 'gap-2.5 flex-1 min-w-0' : 'gap-3.5'}`}>
        {/* Top Row: Logo + Title + Bookmark */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <WebsiteLogo src={website.resolved_logo} name={website.name} size="md" />

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Link
                  to={`/websites/${website.slug}`}
                  className="font-bold text-base text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors truncate"
                >
                  {website.name}
                </Link>
                {website.is_verified && (
                  <span
                    title="Verified website"
                    className="inline-flex items-center text-sky-500 shrink-0"
                  >
                    <BadgeCheck className="w-4 h-4" />
                  </span>
                )}
              </div>
              <p className="text-xs font-mono text-[var(--text-muted)] truncate">
                {website.domain}
              </p>
            </div>
          </div>

          {!isList && (
            <button
              type="button"
              onClick={handleBookmarkClick}
              aria-label={saved ? 'Remove bookmark' : 'Save website'}
              className={`p-2 rounded-xl border transition-colors shrink-0 ${
                saved
                  ? 'border-[var(--accent-primary)] bg-violet-500/15 text-[var(--accent-primary)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
            </button>
          )}
        </div>

        {/* Category + Subcategory + Demo indicator */}
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/explore?category=${website.category_slug}`}
            className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-violet-500/10 text-[var(--accent-primary)] hover:bg-violet-500/20 transition-colors"
          >
            {website.category_name}
          </Link>
          {website.subcategory && (
            <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--bg-secondary)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
              {website.subcategory}
            </span>
          )}
          {website.is_demo && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-500/10 text-amber-500 border border-amber-500/20">
              Demo
            </span>
          )}
        </div>

        {/* Description */}
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-2">
          {website.short_description}
        </p>

        {/* Meta row: Rating, Reviews, Country, Date */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--text-muted)] pt-1">
          <span className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)]">
            <Star
              className={`w-3.5 h-3.5 ${
                website.average_rating
                  ? 'text-amber-400 fill-amber-400'
                  : 'text-[var(--text-muted)]'
              }`}
            />
            {website.average_rating !== null ? (
              <>
                {website.average_rating.toFixed(1)}/5{' '}
                <span className="text-[var(--text-muted)] font-normal">
                  ({website.review_count})
                </span>
              </>
            ) : (
              <span className="text-[var(--text-muted)] font-normal">Not rated yet</span>
            )}
          </span>

          <span className="inline-flex items-center gap-1">
            <Globe2 className="w-3.5 h-3.5" />
            {website.country}
          </span>

          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            {formattedDate}
          </span>
        </div>
      </div>

      {/* Actions */}
      <div
        className={`flex items-center gap-2.5 ${
          isList
            ? 'shrink-0 pt-2 md:pt-0'
            : 'pt-3 border-t border-[var(--border-subtle)]'
        }`}
      >
        {isList && (
          <button
            type="button"
            onClick={handleBookmarkClick}
            aria-label={saved ? 'Remove bookmark' : 'Save website'}
            className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
              saved
                ? 'border-[var(--accent-primary)] bg-violet-500/15 text-[var(--accent-primary)]'
                : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
          </button>
        )}

        <Link
          to={`/go/${website.id}`}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white accent-gradient-bg hover:opacity-95 transition-opacity whitespace-nowrap"
        >
          <span>Visit Website</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>

        <Link
          to={`/websites/${website.slug}`}
          className="flex-1 inline-flex items-center justify-center px-3.5 py-2 rounded-xl text-xs font-semibold border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap"
        >
          View Details
        </Link>
      </div>
    </article>
  );
};
