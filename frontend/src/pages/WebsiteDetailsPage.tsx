import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  BadgeCheck,
  Bookmark,
  Calendar,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Flag,
  GitCompare,
  Globe2,
  Loader2,
  MessageSquare,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import {
  createReview,
  deleteReview,
  fetchWebsiteDetail,
  submitReport,
  toggleBookmark,
  updateReview,
} from '@/services/authApi';
import { useAuth } from '@/context/AuthContext';
import type { WebsiteDetailData, WebsiteReview } from '@/types/website';
import { WebsiteCard } from '@/components/websites/WebsiteCard';
import { WebsiteLogo } from '@/components/websites/WebsiteLogo';
import { useGsapContext } from '@/animations/useGsap';
import { gsap } from '@/animations/gsapConfig';

export const WebsiteDetailsPage: React.FC = () => {
  const { slug = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [site, setSite] = useState<WebsiteDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [bookmarked, setBookmarked] = useState(false);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);

  // Review form
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewBody, setReviewBody] = useState('');
  const [editingReviewId, setEditingReviewId] = useState<number | null>(null);
  const [reviewSort, setReviewSort] = useState<'newest' | 'oldest' | 'highest_rated'>('newest');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  // Report modal
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReviewId, setReportReviewId] = useState<number | undefined>(undefined);
  const [reportReason, setReportReason] = useState('misleading');
  const [reportDetails, setReportDetails] = useState('');
  const [reportMsg, setReportMsg] = useState<string | null>(null);

  const loadSite = useCallback(async () => {
    if (!slug) return;
    try {
      setLoading(true);
      setError(null);
      const data = await fetchWebsiteDetail(slug, reviewSort);
      setSite(data);
      setBookmarked(data.is_bookmarked);
    } catch {
      setError('Website not found or unavailable.');
    } finally {
      setLoading(false);
    }
  }, [slug, reviewSort]);

  useEffect(() => {
    loadSite();
  }, [loadSite]);

  const containerRef = useGsapContext<HTMLDivElement>(
    (_ctx, el) => {
      gsap.from(el.querySelectorAll('.detail-reveal'), {
        y: 16,
        opacity: 0,
        duration: 0.5,
        stagger: 0.06,
        ease: 'power3.out',
        clearProps: 'transform',
      });
    },
    [site?.id]
  );

  const handleBookmark = async () => {
    if (!user) {
      navigate('/signin');
      return;
    }
    if (!site || bookmarkBusy) return;
    try {
      setBookmarkBusy(true);
      const res = await toggleBookmark(site.slug);
      setBookmarked(res.bookmarked);
    } finally {
      setBookmarkBusy(false);
    }
  };

  const handleAddToCompare = () => {
    if (!site) return;
    const raw = localStorage.getItem('linkspot_compare');
    const existing: string[] = raw ? JSON.parse(raw) : [];
    const next = existing.includes(site.slug)
      ? existing
      : [...existing.slice(-2), site.slug];
    localStorage.setItem('linkspot_compare', JSON.stringify(next));
    navigate('/compare');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!site) return;
    try {
      setReviewSubmitting(true);
      setReviewError(null);
      if (editingReviewId) {
        await updateReview(editingReviewId, {
          rating,
          title: reviewTitle.trim(),
          body: reviewBody.trim(),
        });
      } else {
        await createReview(site.slug, {
          rating,
          title: reviewTitle.trim(),
          body: reviewBody.trim(),
        });
      }
      setReviewTitle('');
      setReviewBody('');
      setRating(5);
      setEditingReviewId(null);
      await loadSite();
    } catch (err) {
      setReviewError((err as Error).message || 'Could not save review.');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleStartEdit = (rev: WebsiteReview) => {
    setEditingReviewId(rev.id);
    setRating(rev.rating);
    setReviewTitle(rev.title);
    setReviewBody(rev.body);
    document.getElementById('review-form')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleDeleteReview = async (reviewId: number) => {
    await deleteReview(reviewId);
    await loadSite();
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!site) return;
    const res = await submitReport({
      website_id: site.id,
      review_id: reportReviewId,
      reason: reportReason,
      details: reportDetails,
    });
    setReportMsg(res.detail);
    setReportDetails('');
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--accent-primary)] mx-auto" />
      </div>
    );
  }

  if (error || !site) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">{error}</h1>
        <Link
          to="/explore"
          className="inline-block px-5 py-2.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg"
        >
          Back to Explore
        </Link>
      </div>
    );
  }

  const hasReviewed = site.reviews.some((r) => r.is_owner);

  return (
    <div ref={containerRef} className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Main Header Card */}
      <div className="detail-reveal surface-card rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="flex items-start gap-4 sm:gap-5">
            <WebsiteLogo src={site.resolved_logo} name={site.name} size="lg" />

            <div className="space-y-2 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl sm:text-4xl font-extrabold text-[var(--text-primary)]">
                  {site.name}
                </h1>
                {site.is_verified && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-500">
                    <BadgeCheck className="w-3.5 h-3.5" />
                    Verified
                  </span>
                )}
              </div>

              <p className="text-sm font-mono text-[var(--text-muted)] break-all">
                Domain: {site.domain} · {site.url}
              </p>

              <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-[var(--text-secondary)]">
                <Link
                  to={`/explore?category=${site.category_slug}`}
                  className="px-3 py-1 rounded-lg font-medium bg-violet-500/10 text-[var(--accent-primary)]"
                >
                  {site.category_name}
                </Link>
                <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)]">
                  <Star
                    className={`w-4 h-4 ${
                      site.average_rating ? 'text-amber-400 fill-amber-400' : 'text-[var(--text-muted)]'
                    }`}
                  />
                  {site.average_rating !== null
                    ? `${site.average_rating.toFixed(1)}/5 (${site.review_count} reviews)`
                    : 'Not rated yet'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Globe2 className="w-4 h-4" />
                  {site.country}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  {new Date(site.approved_at || site.created_at).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to={`/go/${site.id}`}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg shadow-md shadow-violet-500/20 hover:opacity-95"
            >
              <span>Visit Official Website</span>
              <ExternalLink className="w-4 h-4" />
            </Link>

            <button
              type="button"
              onClick={handleBookmark}
              disabled={bookmarkBusy}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium border transition-colors ${
                bookmarked
                  ? 'border-[var(--accent-primary)] bg-violet-500/15 text-[var(--accent-primary)]'
                  : 'border-[var(--border-strong)] text-[var(--text-primary)]'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${bookmarked ? 'fill-current' : ''}`} />
              <span>{bookmarked ? 'Saved' : 'Save Website'}</span>
            </button>

            <button
              type="button"
              onClick={handleAddToCompare}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium border border-[var(--border-strong)] text-[var(--text-primary)]"
            >
              <GitCompare className="w-4 h-4" />
              <span>Compare</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setReportReviewId(undefined);
                setReportMsg(null);
                setReportOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-rose-500"
            >
              <Flag className="w-4 h-4" />
              <span>Report</span>
            </button>
          </div>
        </div>

        {site.resolved_thumbnail && (
          <img
            src={site.resolved_thumbnail}
            alt={`${site.name} preview`}
            className="w-full max-h-96 object-cover rounded-2xl border border-[var(--border-subtle)]"
          />
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">About {site.name}</h2>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
              {site.detailed_description}
            </p>
            {site.additional_info && (
              <div className="surface-elevated rounded-2xl p-4 space-y-1">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Additional Information
                </h3>
                <p className="text-sm text-[var(--text-secondary)]">{site.additional_info}</p>
              </div>
            )}
          </div>

          <div className="surface-elevated rounded-2xl p-5 space-y-4">
            {site.target_audience && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  Target Audience
                </h3>
                <p className="text-sm text-[var(--text-primary)] mt-1">{site.target_audience}</p>
              </div>
            )}

            {site.features.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                  Website Features
                </h3>
                <div className="flex flex-wrap gap-2">
                  {site.features.map((f) => (
                    <span
                      key={f}
                      className="px-2.5 py-1 rounded-lg text-xs font-medium bg-violet-500/10 text-[var(--accent-primary)]"
                    >
                      {f}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="detail-reveal grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 surface-card rounded-3xl p-6 space-y-4" id="review-form">
          <h2 className="text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[var(--accent-primary)]" />
            {editingReviewId ? 'Edit Your Review' : 'Write a Review'}
          </h2>

          {!user ? (
            <div className="space-y-3">
              <p className="text-sm text-[var(--text-secondary)]">
                Sign in to rate {site.name} and share your experience with the community.
              </p>
              <Link
                to="/signin"
                className="inline-block px-5 py-2.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg"
              >
                Sign In to Review
              </Link>
            </div>
          ) : hasReviewed && !editingReviewId ? (
            <p className="text-sm text-[var(--text-secondary)]">
              You already have an active review for {site.name}. Use the edit button on
              your review to update it.
            </p>
          ) : (
            <form onSubmit={handleReviewSubmit} className="space-y-4">
              {reviewError && <p className="text-xs text-rose-500">{reviewError}</p>}

              <div className="space-y-1.5">
                <span className="block text-sm font-medium text-[var(--text-primary)]">
                  Your Rating
                </span>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star} stars`}
                      className="p-1"
                    >
                      <Star
                        className={`w-6 h-6 transition-colors ${
                          star <= rating
                            ? 'text-amber-400 fill-amber-400'
                            : 'text-[var(--text-muted)]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="text"
                maxLength={150}
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="Review title"
                className="w-full px-4 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
              />

              <textarea
                rows={4}
                value={reviewBody}
                onChange={(e) => setReviewBody(e.target.value)}
                placeholder="Share your honest experience (min 10 characters)..."
                className="w-full px-4 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
              />

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={reviewSubmitting}
                  className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg disabled:opacity-60"
                >
                  {reviewSubmitting
                    ? 'Saving...'
                    : editingReviewId
                    ? 'Update Review'
                    : 'Submit Review'}
                </button>
                {editingReviewId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingReviewId(null);
                      setReviewTitle('');
                      setReviewBody('');
                    }}
                    className="px-4 py-2.5 rounded-xl text-sm border border-[var(--border-strong)]"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          )}
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-[var(--text-primary)]">
              Community Reviews ({site.review_count})
            </h2>
            <select
              aria-label="Sort reviews"
              value={reviewSort}
              onChange={(e) =>
                setReviewSort(e.target.value as 'newest' | 'oldest' | 'highest_rated')
              }
              className="px-3 py-1.5 rounded-xl text-xs bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--text-primary)]"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="highest_rated">Highest Rated</option>
            </select>
          </div>

          {site.rating_distribution && site.review_count > 0 && (
            <div className="surface-card rounded-2xl p-4 space-y-2">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = site.rating_distribution?.[String(star)] || 0;
                const pct = site.review_count ? Math.round((count / site.review_count) * 100) : 0;
                return (
                  <div key={star} className="flex items-center gap-3 text-xs">
                    <span className="w-10 font-medium text-[var(--text-secondary)]">
                      {star} ★
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-[var(--bg-secondary)] overflow-hidden">
                      <div
                        className="h-full bg-amber-400 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-8 text-right text-[var(--text-muted)]">{count}</span>
                  </div>
                );
              })}
            </div>
          )}

          {site.reviews.length === 0 ? (
            <div className="surface-card rounded-2xl p-8 text-center">
              <p className="text-sm text-[var(--text-secondary)]">
                Be the first to share your experience.
              </p>
            </div>
          ) : (
            site.reviews.map((rev) => (
              <div key={rev.id} className="surface-card rounded-2xl p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-sm text-[var(--text-primary)]">
                      {rev.title}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      by {rev.author_name} (@{rev.author_username}) ·{' '}
                      {new Date(rev.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 shrink-0">
                    <Star className="w-3.5 h-3.5 fill-amber-400" />
                    {rev.rating}/5
                  </span>
                </div>

                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {rev.body}
                </p>

                <div className="flex items-center gap-3 pt-1 text-xs">
                  {rev.is_owner ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStartEdit(rev)}
                        className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteReview(rev.id)}
                        className="inline-flex items-center gap-1 text-rose-500 hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setReportReviewId(rev.id);
                        setReportMsg(null);
                        setReportOpen(true);
                      }}
                      className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-rose-500"
                    >
                      <Flag className="w-3 h-3" />
                      Report review
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Similar Websites */}
      {site.similar_websites.length > 0 && (
        <section className="detail-reveal space-y-5">
          <h2 className="text-2xl font-bold text-[var(--text-primary)]">
            Similar Websites
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {site.similar_websites.map((sim) => (
              <WebsiteCard key={sim.id} website={sim} viewMode="grid" />
            ))}
          </div>
        </section>
      )}

      {/* Report Modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 bg-black/60">
          <div className="surface-card rounded-3xl p-6 w-full max-w-md space-y-4 shadow-2xl">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              {reportReviewId ? 'Report Review' : `Report ${site.name}`}
            </h2>

            {reportMsg ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm text-emerald-500">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{reportMsg}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="w-full py-2.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleReportSubmit} className="space-y-4">
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                >
                  <option value="broken_link">Broken Link</option>
                  <option value="misleading">Misleading Information</option>
                  <option value="spam">Spam</option>
                  <option value="fraudulent">Suspicious or Fraudulent</option>
                  <option value="inappropriate">Inappropriate Content</option>
                  <option value="other">Other</option>
                </select>
                <textarea
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Optional details for moderators..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                />
                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setReportOpen(false)}
                    className="px-4 py-2 rounded-xl text-sm border border-[var(--border-strong)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl text-sm font-semibold text-white accent-gradient-bg"
                  >
                    Submit Report
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
