import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  ExternalLink,
  Globe2,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { fetchRedirectInfo, proceedToExternalWebsite } from '@/services/authApi';
import { WebsiteLogo } from '@/components/websites/WebsiteLogo';
import { useGsapContext } from '@/animations/useGsap';
import { gsap } from '@/animations/gsapConfig';

export const RedirectConfirmPage: React.FC = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();

  const [info, setInfo] = useState<{
    id: number;
    name: string;
    slug: string;
    url: string;
    domain: string;
    category_name: string;
    subcategory: string;
    short_description: string;
    detailed_description: string;
    country: string;
    features: string[];
    is_verified: boolean;
    resolved_logo: string | null;
    resolved_thumbnail: string | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    fetchRedirectInfo(id)
      .then(setInfo)
      .catch(() => setError('This website link is unavailable or not approved.'))
      .finally(() => setLoading(false));
  }, [id]);

  const pageRef = useGsapContext<HTMLDivElement>(
    (_ctx, el) => {
      gsap.fromTo(
        el.querySelectorAll('.redir-reveal'),
        { y: 16, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.45,
          stagger: 0.05,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        }
      );
    },
    [info?.id]
  );

  const handleContinue = async () => {
    if (!info || redirecting) return;
    try {
      setRedirecting(true);
      const res = await proceedToExternalWebsite(info.id);
      window.location.assign(res.redirect_url);
    } catch {
      setError('Unable to redirect to this destination.');
      setRedirecting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--accent-primary)]" />
      </div>
    );
  }

  if (error || !info) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">{error}</h1>
        <Link
          to="/explore"
          className="inline-block px-5 py-2.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg"
        >
          Back to LinkSPOT
        </Link>
      </div>
    );
  }

  return (
    <div ref={pageRef} className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Top Back Action */}
      <div className="redir-reveal flex items-center justify-between gap-4 flex-wrap">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to LinkSPOT</span>
        </button>

        <span className="text-xs font-mono text-[var(--text-muted)]">
          External Destination Confirmation
        </span>
      </div>

      {/* Full-Page Destination Header */}
      <div className="redir-reveal pb-8 border-b border-[var(--border-subtle)] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start gap-5 min-w-0">
          <WebsiteLogo src={info.resolved_logo} name={info.name} size="lg" />
          <div className="space-y-2 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--text-primary)]">
                {info.name}
              </h1>
              {info.is_verified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-500">
                  <BadgeCheck className="w-3.5 h-3.5" /> Verified
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm text-[var(--text-secondary)]">
              <span className="px-2.5 py-1 rounded-lg font-medium bg-violet-500/10 text-[var(--accent-primary)]">
                {info.category_name}
              </span>
              {info.subcategory && (
                <span className="px-2.5 py-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
                  {info.subcategory}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Globe2 className="w-4 h-4" /> {info.country}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 shrink-0">
          <Link
            to={`/websites/${info.slug}`}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/5"
          >
            Back to Details
          </Link>
          <button
            type="button"
            onClick={handleContinue}
            disabled={redirecting}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white accent-gradient-bg shadow-md shadow-violet-500/20 hover:opacity-95 disabled:opacity-60 cursor-pointer"
          >
            {redirecting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ExternalLink className="w-4 h-4" />
            )}
            <span>{redirecting ? 'Redirecting...' : 'Continue to Website'}</span>
          </button>
        </div>
      </div>

      {/* Destination URL Banner */}
      <div className="redir-reveal surface-card rounded-2xl p-5 space-y-1.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Complete Destination URL ({info.domain})
        </span>
        <p className="text-sm sm:text-base font-mono font-semibold text-[var(--accent-primary)] break-all">
          {info.url}
        </p>
      </div>

      {/* Full-Page Metadata Preview & Safety Notice */}
      <div className="redir-reveal grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-5">
          {info.resolved_thumbnail && (
            <img
              src={info.resolved_thumbnail}
              alt={`${info.name} preview`}
              className="w-full max-h-96 object-cover rounded-2xl border border-[var(--border-subtle)]"
            />
          )}

          <div className="space-y-2">
            <h2 className="text-xl font-bold text-[var(--text-primary)]">
              Website Summary
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              {info.detailed_description || info.short_description}
            </p>
          </div>

          {info.features.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {info.features.map((f) => (
                <span
                  key={f}
                  className="px-3 py-1 rounded-lg text-xs font-medium bg-violet-500/10 text-[var(--accent-primary)]"
                >
                  {f}
                </span>
              ))}
            </div>
          )}
        </div>

        <aside className="lg:col-span-4 space-y-4">
          <div className="surface-card rounded-2xl p-5 space-y-3 border-amber-500/30 bg-amber-500/5">
            <div className="flex items-center gap-2 text-amber-500 font-bold text-sm">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <span>External Redirect Safety Notice</span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              You are viewing LinkSPOT&apos;s stored listing metadata for{' '}
              <strong>{info.name}</strong>. Clicking <strong>Continue to Website</strong>{' '}
              will leave LinkSPOT and open the external destination above. LinkSPOT does
              not control or guarantee external websites.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};
