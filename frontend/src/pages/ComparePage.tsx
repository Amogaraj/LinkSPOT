import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, GitCompare, Star, Trash2 } from 'lucide-react';
import { fetchWebsiteDetail } from '@/services/authApi';
import type { WebsiteDetailData } from '@/types/website';

export const ComparePage: React.FC = () => {
  const [items, setItems] = useState<WebsiteDetailData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const raw = localStorage.getItem('linkspot_compare');
    const slugs: string[] = raw ? JSON.parse(raw) : [];
    if (!slugs.length) {
      setLoading(false);
      return;
    }
    Promise.all(slugs.map((s) => fetchWebsiteDetail(s).catch(() => null)))
      .then((res) => setItems(res.filter((x): x is WebsiteDetailData => x !== null)))
      .finally(() => setLoading(false));
  }, []);

  const removeItem = (slug: string) => {
    const next = items.filter((i) => i.slug !== slug);
    setItems(next);
    localStorage.setItem('linkspot_compare', JSON.stringify(next.map((i) => i.slug)));
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-extrabold text-[var(--text-primary)] flex items-center gap-2.5">
            <GitCompare className="w-7 h-7 text-[var(--accent-primary)]" />
            Compare Websites
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Compare up to 3 websites side-by-side across ratings, reviews, country, and features.
          </p>
        </div>
        <Link
          to="/explore"
          className="px-4 py-2 rounded-xl text-sm font-semibold border border-[var(--border-strong)]"
        >
          Browse More Websites
        </Link>
      </div>

      {loading ? (
        <p className="text-sm text-[var(--text-secondary)]">Loading comparison...</p>
      ) : items.length === 0 ? (
        <div className="surface-card rounded-2xl p-12 text-center space-y-3">
          <p className="text-base font-semibold text-[var(--text-primary)]">
            No websites selected for comparison yet.
          </p>
          <p className="text-sm text-[var(--text-secondary)]">
            Open any website details page and click &ldquo;Compare&rdquo; to add it here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {items.map((site) => (
            <div key={site.id} className="surface-card rounded-2xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link
                    to={`/websites/${site.slug}`}
                    className="font-bold text-lg text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                  >
                    {site.name}
                  </Link>
                  <p className="text-xs font-mono text-[var(--text-muted)]">{site.domain}</p>
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(site.slug)}
                  aria-label={`Remove ${site.name}`}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-500"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Category</span>
                  <span className="font-medium text-[var(--text-primary)]">{site.category_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Rating</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)]">
                    <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    {site.average_rating !== null ? `${site.average_rating.toFixed(1)}/5` : 'Not rated'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Reviews</span>
                  <span className="font-medium text-[var(--text-primary)]">{site.review_count}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Country</span>
                  <span className="font-medium text-[var(--text-primary)]">{site.country}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Verified</span>
                  <span className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)]">
                    {site.is_verified ? (
                      <>
                        <BadgeCheck className="w-4 h-4 text-sky-500" /> Yes
                      </>
                    ) : (
                      'No'
                    )}
                  </span>
                </div>
              </div>

              {site.features.length > 0 && (
                <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap gap-1.5">
                  {site.features.map((f) => (
                    <span
                      key={f}
                      className="px-2 py-0.5 rounded-md text-xs bg-violet-500/10 text-[var(--accent-primary)]"
                    >
                      {f}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
