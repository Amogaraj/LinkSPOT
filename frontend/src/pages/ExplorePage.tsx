import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Filter,
  LayoutGrid,
  List,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { fetchCategories, fetchExploreWebsites } from '@/services/api';
import type {
  Category,
  ExploreQueryParams,
  ExploreResponse,
  SortOption,
} from '@/types/website';
import { WebsiteCard } from '@/components/websites/WebsiteCard';
import { WebsiteCardSkeleton } from '@/components/websites/WebsiteCardSkeleton';
import { useGsapContext } from '@/animations/useGsap';
import { animateStaggerCards, refreshScrollTriggers } from '@/animations/presets';
import { gsap, prefersReducedMotion } from '@/animations/gsapConfig';

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'recently_added', label: 'Recently Added' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'highest_rated', label: 'Highest Rated' },
  { value: 'lowest_rated', label: 'Lowest Rated' },
  { value: 'most_reviewed', label: 'Most Reviewed' },
  { value: 'alpha_asc', label: 'Alphabetical A–Z' },
  { value: 'alpha_desc', label: 'Alphabetical Z–A' },
  { value: 'most_visited', label: 'Most Visited' },
];

const RATING_OPTIONS = [
  { value: '', label: 'All Ratings' },
  { value: '4.5-5', label: '4.5 – 5 Stars' },
  { value: '4-4.5', label: '4.0 – 4.5 Stars' },
  { value: '3-4', label: '3.0 – 4.0 Stars' },
  { value: '2-3', label: '2.0 – 3.0 Stars' },
  { value: '1-2', label: '1.0 – 2.0 Stars' },
  { value: 'not_rated', label: 'Not Rated' },
];

export const ExplorePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const [categories, setCategories] = useState<Category[]>([]);
  const [categorySearch, setCategorySearch] = useState('');
  const [data, setData] = useState<ExploreResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const handleViewModeChange = (nextMode: 'grid' | 'list') => {
    if (nextMode === viewMode) return;
    setViewMode(nextMode);
    if (!prefersReducedMotion() && resultsRef.current) {
      gsap.fromTo(
        resultsRef.current,
        { opacity: 0.72, y: 6 },
        {
          opacity: 1,
          y: 0,
          duration: 0.24,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          onComplete: () => refreshScrollTriggers(),
        }
      );
    }
  };

  // Committed query state derived from URL
  const committedParams: ExploreQueryParams = useMemo(() => {
    const catParam = searchParams.get('category') || '';
    return {
      q: searchParams.get('q') || '',
      category: catParam ? catParam.split(',').filter(Boolean) : [],
      audience: (searchParams.get('audience') as ExploreQueryParams['audience']) || '',
      rating: searchParams.get('rating') || '',
      country: searchParams.get('country') || '',
      sort: (searchParams.get('sort') as SortOption) || 'recently_added',
      verified: searchParams.get('verified') === 'true',
      recent: searchParams.get('recent') === 'true',
      most_reviewed: searchParams.get('most_reviewed') === 'true',
      free_service: searchParams.get('free_service') === 'true',
      online_shopping: searchParams.get('online_shopping') === 'true',
      international: searchParams.get('international') === 'true',
      regional: searchParams.get('regional') === 'true',
      page: Number(searchParams.get('page') || '1'),
    };
  }, [searchParams]);

  // Draft filter state (applied via "Apply Filters")
  const [draft, setDraft] = useState<ExploreQueryParams>(committedParams);

  useEffect(() => {
    setDraft(committedParams);
  }, [committedParams]);

  useEffect(() => {
    const controller = new AbortController();
    fetchCategories(controller.signal)
      .then(setCategories)
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const loadResults = async (signal?: AbortSignal) => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchExploreWebsites(committedParams, signal);
      setData(res);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError('Could not load websites. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    loadResults(controller.signal);
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [committedParams]);

  const resultsRef = useGsapContext<HTMLDivElement>(
    (_ctx, el) => {
      const cards = el.querySelectorAll('.website-card');
      if (cards.length) animateStaggerCards(cards);
      refreshScrollTriggers();
    },
    [data?.results]
  );

  const commitFilters = (next: ExploreQueryParams) => {
    const params = new URLSearchParams();
    if (next.q?.trim()) params.set('q', next.q.trim());
    if (next.category && next.category.length) params.set('category', next.category.join(','));
    if (next.audience) params.set('audience', next.audience);
    if (next.rating) params.set('rating', next.rating);
    if (next.country) params.set('country', next.country);
    if (next.sort && next.sort !== 'recently_added') params.set('sort', next.sort);
    if (next.verified) params.set('verified', 'true');
    if (next.recent) params.set('recent', 'true');
    if (next.most_reviewed) params.set('most_reviewed', 'true');
    if (next.free_service) params.set('free_service', 'true');
    if (next.online_shopping) params.set('online_shopping', 'true');
    if (next.international) params.set('international', 'true');
    if (next.regional) params.set('regional', 'true');
    if (next.page && next.page > 1) params.set('page', String(next.page));
    setSearchParams(params);
    setMobileFiltersOpen(false);
  };

  const handleClearAll = () => {
    const reset: ExploreQueryParams = { sort: 'recently_added', page: 1 };
    setDraft(reset);
    setCategorySearch('');
    setSearchParams(new URLSearchParams());
    setMobileFiltersOpen(false);
  };

  const toggleDraftCategory = (slug: string) => {
    const current = draft.category || [];
    const next = current.includes(slug)
      ? current.filter((c) => c !== slug)
      : [...current, slug];
    setDraft({ ...draft, category: next, page: 1 });
  };

  const filteredCategories = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => c.name.toLowerCase().includes(q));
  }, [categories, categorySearch]);

  // Active chips for quick removal
  const activeChips: { key: string; label: string; onRemove: () => void }[] = [];
  if (committedParams.q) {
    activeChips.push({
      key: 'q',
      label: `Search: "${committedParams.q}"`,
      onRemove: () => commitFilters({ ...committedParams, q: '', page: 1 }),
    });
  }
  committedParams.category?.forEach((slug) => {
    const match = categories.find((c) => c.slug === slug);
    activeChips.push({
      key: `cat-${slug}`,
      label: match?.name || slug,
      onRemove: () =>
        commitFilters({
          ...committedParams,
          category: committedParams.category?.filter((c) => c !== slug),
          page: 1,
        }),
    });
  });
  if (committedParams.audience) {
    const audienceLabel =
      committedParams.audience === 'men'
        ? "Men's Fashion"
        : committedParams.audience === 'women'
        ? "Women's Fashion"
        : "Children's Fashion";
    activeChips.push({
      key: 'audience',
      label: audienceLabel,
      onRemove: () => commitFilters({ ...committedParams, audience: '', page: 1 }),
    });
  }
  if (committedParams.rating) {
    activeChips.push({
      key: 'rating',
      label: `Rating: ${committedParams.rating}`,
      onRemove: () => commitFilters({ ...committedParams, rating: '', page: 1 }),
    });
  }
  if (committedParams.country) {
    activeChips.push({
      key: 'country',
      label: `Country: ${committedParams.country}`,
      onRemove: () => commitFilters({ ...committedParams, country: '', page: 1 }),
    });
  }
  const toggleChips: [keyof ExploreQueryParams, string][] = [
    ['verified', 'Verified'],
    ['recent', 'Recently Added'],
    ['most_reviewed', 'Most Reviewed'],
    ['free_service', 'Free Services'],
    ['online_shopping', 'Online Shopping'],
    ['international', 'International'],
    ['regional', 'Regional'],
  ];
  toggleChips.forEach(([field, label]) => {
    if (committedParams[field]) {
      activeChips.push({
        key: field,
        label,
        onRemove: () => commitFilters({ ...committedParams, [field]: false, page: 1 }),
      });
    }
  });

  const totalPages = data ? Math.max(1, Math.ceil(data.count / 12)) : 1;
  const currentPage = committedParams.page || 1;

  const filterPanelContent = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-base text-[var(--text-primary)] flex items-center gap-2">
          <Filter className="w-4 h-4 text-[var(--accent-primary)]" />
          Filters
        </h2>
        <button
          type="button"
          onClick={handleClearAll}
          className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
        >
          Clear All
        </button>
      </div>

      {/* Category Filter + Search within categories */}
      <div className="space-y-2.5">
        <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Categories
        </label>
        <input
          type="search"
          value={categorySearch}
          onChange={(e) => setCategorySearch(e.target.value)}
          placeholder="Search categories..."
          className="w-full px-3 py-2 rounded-xl text-xs bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
        />
        <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
          {filteredCategories.map((cat) => {
            const checked = draft.category?.includes(cat.slug) || false;
            return (
              <label
                key={cat.slug}
                className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer text-sm"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleDraftCategory(cat.slug)}
                    className="rounded accent-violet-600"
                  />
                  <span className="truncate text-[var(--text-secondary)]">
                    {cat.name}
                  </span>
                </span>
                <span className="text-xs text-[var(--text-muted)] shrink-0">
                  {cat.website_count}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Rating Filter */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Rating
        </label>
        <div className="space-y-1">
          {RATING_OPTIONS.map((opt) => (
            <label
              key={opt.value}
              className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer text-sm text-[var(--text-secondary)]"
            >
              <input
                type="radio"
                name="rating-filter"
                checked={draft.rating === opt.value}
                onChange={() => setDraft({ ...draft, rating: opt.value, page: 1 })}
                className="accent-violet-600"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Country Filter */}
      <div className="space-y-2">
        <label
          htmlFor="country-select"
          className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]"
        >
          Country
        </label>
        <select
          id="country-select"
          value={draft.country || ''}
          onChange={(e) => setDraft({ ...draft, country: e.target.value, page: 1 })}
          className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
        >
          <option value="">All Countries</option>
          {(data?.available_countries || []).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Other Filters */}
      <div className="space-y-2">
        <span className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Attributes
        </span>
        <div className="space-y-1.5">
          {toggleChips.map(([field, label]) => (
            <label
              key={field}
              className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer text-sm text-[var(--text-secondary)]"
            >
              <input
                type="checkbox"
                checked={Boolean(draft[field])}
                onChange={(e) =>
                  setDraft({ ...draft, [field]: e.target.checked, page: 1 })
                }
                className="rounded accent-violet-600"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={() => commitFilters({ ...draft, page: 1 })}
        className="w-full py-2.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg shadow-sm hover:opacity-95 transition-opacity"
      >
        Apply Filters
      </button>
    </div>
  );

  const activeSortLabel =
    SORT_OPTIONS.find((s) => s.value === (committedParams.sort || 'recently_added'))?.label ||
    'Recently Added';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* 1. Explore Page Heading */}
      <div className="space-y-2">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--text-primary)]">
          Explore Websites
        </h1>
        <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-2xl">
          Discover community-submitted online stores, tools, and platforms with verified
          ratings and reviews.
        </p>
      </div>

      {/* 2. Dedicated Search Bar Container & Fashion Audience Pills (No outer box) */}
      <div className="pb-6 border-b border-[var(--border-subtle)] space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            commitFilters({ ...draft, page: 1 });
          }}
          className="flex flex-col sm:flex-row gap-3 max-w-3xl"
          role="search"
        >
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={draft.q || ''}
              onChange={(e) => setDraft({ ...draft, q: e.target.value })}
              placeholder="Search by name, domain, category, or keyword..."
              aria-label="Search websites"
              className="w-full pl-10 pr-4 py-3 rounded-xl text-sm bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-3 rounded-xl text-sm font-semibold text-white accent-gradient-bg hover:opacity-95 transition-opacity shrink-0"
          >
            Search
          </button>
        </form>

        {/* Men, Women & Children Fashion Browsing */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mr-1">
            Fashion &amp; Clothing:
          </span>
          {(
            [
              ['', 'All'],
              ['men', "Men's Fashion"],
              ['women', "Women's Fashion"],
              ['children', "Children's Fashion"],
            ] as const
          ).map(([val, label]) => {
            const active = (committedParams.audience || '') === val;
            return (
              <button
                key={val || 'all'}
                type="button"
                onClick={() =>
                  commitFilters({
                    ...draft,
                    audience: val,
                    category: val
                      ? Array.from(new Set([...(draft.category || []), 'fashion-clothing']))
                      : draft.category,
                    page: 1,
                  })
                }
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'text-white accent-gradient-bg shadow-sm'
                    : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Desktop Sidebar (Clean, borderless typography & subtle divider) */}
        <aside className="hidden lg:block lg:col-span-3 lg:border-r lg:border-[var(--border-subtle)] lg:pr-7 sticky top-24">
          {filterPanelContent}
        </aside>

        {/* Mobile Filter Drawer */}
        {mobileFiltersOpen && (
          <div className="fixed inset-0 z-[var(--z-modal)] lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/60"
              onClick={() => setMobileFiltersOpen(false)}
            />
            <div className="relative ml-auto w-full max-w-xs h-full bg-[var(--bg-surface)] p-5 overflow-y-auto shadow-2xl">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="mb-4 p-2 rounded-xl border border-[var(--border-subtle)] text-[var(--text-primary)] ml-auto block"
              >
                <X className="w-4 h-4" />
              </button>
              {filterPanelContent}
            </div>
          </div>
        )}

        {/* Results Column */}
        <div className="lg:col-span-9 space-y-6">
          {/* Selected Sort Heading + Sort Controls + View Toggle (Own container, no outer box) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
            <div className="space-y-0.5">
              <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
                {activeSortLabel}
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                {loading ? (
                  'Loading websites...'
                ) : (
                  <>
                    Showing <strong className="text-[var(--text-primary)]">{data?.count ?? 0}</strong>{' '}
                    {data?.count === 1 ? 'website' : 'websites'}
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="lg:hidden inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium border border-[var(--border-strong)] text-[var(--text-primary)]"
              >
                <SlidersHorizontal className="w-4 h-4" />
                Filters
              </button>

              <select
                aria-label="Sort websites"
                value={committedParams.sort || 'recently_added'}
                onChange={(e) =>
                  commitFilters({
                    ...draft,
                    sort: e.target.value as SortOption,
                    page: 1,
                  })
                }
                className="px-3.5 py-2 rounded-xl text-sm bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    Sort: {opt.label}
                  </option>
                ))}
              </select>

              <div className="inline-flex rounded-xl border border-[var(--border-subtle)] p-1 bg-[var(--bg-secondary)]">
                <button
                  type="button"
                  onClick={() => handleViewModeChange('grid')}
                  aria-label="Grid view"
                  className={`p-2 rounded-lg transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-[var(--bg-surface)] text-[var(--accent-primary)] shadow-sm'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleViewModeChange('list')}
                  aria-label="List view"
                  className={`p-2 rounded-lg transition-colors ${
                    viewMode === 'list'
                      ? 'bg-[var(--bg-surface)] text-[var(--accent-primary)] shadow-sm'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Active Filter Chips */}
          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-violet-500/10 text-[var(--accent-primary)] hover:bg-violet-500/20"
                >
                  <span>{chip.label}</span>
                  <X className="w-3 h-3" />
                </button>
              ))}
            </div>
          )}

          {/* Loading Skeletons */}
          {loading && (
            <div
              className={
                viewMode === 'grid'
                  ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5'
                  : 'space-y-4'
              }
            >
              {Array.from({ length: 6 }).map((_, idx) => (
                <WebsiteCardSkeleton key={idx} viewMode={viewMode} />
              ))}
            </div>
          )}

          {/* Error State */}
          {error && !loading && (
            <div className="surface-card rounded-2xl p-10 text-center space-y-3">
              <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
              <p className="text-sm text-[var(--text-secondary)]">{error}</p>
              <button
                type="button"
                onClick={() => loadResults()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white accent-gradient-bg"
              >
                <RefreshCw className="w-4 h-4" />
                Retry
              </button>
            </div>
          )}

          {/* Empty State */}
          {!loading && !error && data && data.results.length === 0 && (
            <div className="surface-card rounded-2xl p-12 text-center space-y-3">
              <p className="text-base font-semibold text-[var(--text-primary)]">
                No websites found. Try changing your filters.
              </p>
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex items-center px-4 py-2 rounded-xl text-sm font-semibold border border-[var(--border-strong)] text-[var(--text-primary)]"
              >
                Clear All Filters
              </button>
            </div>
          )}

          {/* Results Grid / List */}
          {!loading && !error && data && data.results.length > 0 && (
            <div
              ref={resultsRef}
              className={
                viewMode === 'grid'
                  ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5'
                  : 'space-y-4'
              }
            >
              {data.results.map((site) => (
                <WebsiteCard key={site.id} website={site} viewMode={viewMode} />
              ))}
            </div>
          )}

          {/* Pagination */}
          {!loading && data && totalPages > 1 && (
            <div className="flex items-center justify-between pt-4">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() =>
                  commitFilters({ ...committedParams, page: currentPage - 1 })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium border border-[var(--border-strong)] disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
              </button>
              <span className="text-sm text-[var(--text-secondary)]">
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() =>
                  commitFilters({ ...committedParams, page: currentPage + 1 })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium border border-[var(--border-strong)] disabled:opacity-40"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
