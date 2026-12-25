import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Globe,
  Image as ImageIcon,
  Loader2,
  Plus,
  Send,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { fetchCategories } from '@/services/api';
import { checkWebsiteDuplicate, submitWebsite } from '@/services/authApi';
import { useAuth } from '@/context/AuthContext';
import type { Category } from '@/types/website';
import { useGsapContext } from '@/animations/useGsap';
import { gsap } from '@/animations/gsapConfig';

export const SubmitWebsitePage: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);

  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [customSubcategory, setCustomSubcategory] = useState('');
  const [shortDesc, setShortDesc] = useState('');
  const [detailedDesc, setDetailedDesc] = useState('');
  const [country, setCountry] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [additionalInfo, setAdditionalInfo] = useState('');

  const [featureInput, setFeatureInput] = useState('');
  const [features, setFeatures] = useState<string[]>([]);

  const [isFreeService, setIsFreeService] = useState(true);
  const [isOnlineShopping, setIsOnlineShopping] = useState(false);
  const [isInternational, setIsInternational] = useState(true);

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [thumbFile, setThumbFile] = useState<File | null>(null);
  const [thumbPreview, setThumbPreview] = useState<string | null>(null);

  const [dupStatus, setDupStatus] = useState<{
    checked: boolean;
    duplicate: boolean;
    valid: boolean;
    detail: string;
  } | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    name: string;
    domain: string;
    status: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => {});
  }, []);

  const pageRef = useGsapContext<HTMLDivElement>((_ctx, el) => {
    gsap.from(el.querySelectorAll('.submit-reveal'), {
      y: 18,
      opacity: 0,
      duration: 0.55,
      stagger: 0.05,
      ease: 'power3.out',
      clearProps: 'transform',
    });
  }, []);

  const handleUrlBlur = async () => {
    if (!url.trim() || !user) return;
    try {
      const res = await checkWebsiteDuplicate(url.trim());
      setDupStatus({ checked: true, ...res });
    } catch {
      setDupStatus(null);
    }
  };

  const addFeature = () => {
    const trimmed = featureInput.trim();
    if (!trimmed || features.includes(trimmed) || features.length >= 12) return;
    setFeatures([...features, trimmed]);
    setFeatureInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const localErrs: Record<string, string> = {};
    if (name.trim().length < 2) localErrs.name = 'Website name is required (min 2 chars).';
    if (!/^https?:\/\/.+\..+/i.test(url.trim())) {
      localErrs.url = 'Enter a valid HTTP or HTTPS URL (e.g. https://example.com).';
    }
    if (!categoryId) localErrs.category_id = 'Please choose a category.';
    if (!shortDesc.trim()) localErrs.short_description = 'Short description is required.';
    if (detailedDesc.trim().length < 20) {
      localErrs.detailed_description = 'Detailed description must be at least 20 characters.';
    }
    if (!country.trim()) localErrs.country = 'Country or region is required.';

    if (Object.keys(localErrs).length > 0) {
      setErrors(localErrs);
      return;
    }

    try {
      setSubmitting(true);
      setErrors({});
      const fd = new FormData();
      fd.append('name', name.trim());
      fd.append('url', url.trim());
      fd.append('category_id', categoryId);
      const resolvedSub =
        subcategory === 'Other' ? customSubcategory.trim() || 'Other' : subcategory;
      if (resolvedSub) fd.append('subcategory', resolvedSub);
      fd.append('short_description', shortDesc.trim());
      fd.append('detailed_description', detailedDesc.trim());
      fd.append('country', country.trim());
      fd.append('target_audience', targetAudience.trim());
      fd.append('additional_info', additionalInfo.trim());
      fd.append('features', JSON.stringify(features));
      fd.append('is_free_service', String(isFreeService));
      fd.append('is_online_shopping', String(isOnlineShopping));
      fd.append('is_international', String(isInternational));
      if (logoFile) fd.append('logo', logoFile);
      if (thumbFile) fd.append('thumbnail', thumbFile);

      const res = await submitWebsite(fd);
      setSubmittedResult(res);
    } catch (err) {
      const typed = err as Error & { errors?: Record<string, string> };
      if (typed.errors) setErrors(typed.errors);
      else setErrors({ general: typed.message || 'Submission failed. Please check your inputs.' });
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--accent-primary)] mx-auto" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <Globe className="w-10 h-10 text-[var(--accent-primary)] mx-auto" />
        <h1 className="text-3xl font-extrabold text-[var(--text-primary)]">
          Sign in to Submit a Website
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Create a LinkSPOT account or sign in to submit websites and track their
          approval status.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link
            to="/signin"
            className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg"
          >
            Sign In
          </Link>
          <Link
            to="/signup"
            className="px-6 py-2.5 rounded-xl text-sm font-semibold border border-[var(--border-strong)]"
          >
            Create Account
          </Link>
        </div>
      </div>
    );
  }

  if (submittedResult) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20">
        <div className="surface-card rounded-3xl p-8 sm:p-10 text-center space-y-5">
          <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)]">
            Submission Received
          </h1>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            <strong>{submittedResult.name}</strong> ({submittedResult.domain}) has been
            submitted with status{' '}
            <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-500 font-semibold uppercase text-xs">
              {submittedResult.status}
            </span>
            . It will appear on LinkSPOT once approved by an administrator.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/profile?tab=submissions"
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg"
            >
              Track My Submissions
            </Link>
            <button
              type="button"
              onClick={() => {
                setSubmittedResult(null);
                setName('');
                setUrl('');
                setShortDesc('');
                setDetailedDesc('');
                setFeatures([]);
                setLogoFile(null);
                setLogoPreview(null);
                setThumbFile(null);
                setThumbPreview(null);
              }}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold border border-[var(--border-strong)]"
            >
              Submit Another
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={pageRef} className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="submit-reveal space-y-3">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-violet-500/10 text-[var(--accent-primary)]">
          <Sparkles className="w-3.5 h-3.5" />
          Community Submission
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--text-primary)]">
          Share a Website Worth Discovering.
        </h1>
        <p className="text-sm sm:text-base text-[var(--text-secondary)]">
          Found something interesting online? Add it to LinkSPOT and let others explore it.
        </p>
      </div>

      {errors.general && (
        <div className="flex items-center gap-2.5 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-sm text-rose-500">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errors.general}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="submit-reveal surface-card rounded-3xl p-6 sm:p-8 space-y-6"
        noValidate
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <label htmlFor="sub-name" className="block text-sm font-medium text-[var(--text-primary)]">
              Website Name *
            </label>
            <input
              id="sub-name"
              type="text"
              maxLength={150}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Fashion World"
              className="w-full px-4 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
            />
            {errors.name && <p className="text-xs text-rose-500">{errors.name}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sub-url" className="block text-sm font-medium text-[var(--text-primary)]">
              Website URL *
            </label>
            <input
              id="sub-url"
              type="url"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setDupStatus(null);
              }}
              onBlur={handleUrlBlur}
              placeholder="https://example.com"
              className="w-full px-4 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
            />
            {errors.url && <p className="text-xs text-rose-500">{errors.url}</p>}
            {!errors.url && dupStatus?.checked && (
              <p
                className={`text-xs ${
                  dupStatus.duplicate || !dupStatus.valid
                    ? 'text-rose-500'
                    : 'text-emerald-500'
                }`}
              >
                {dupStatus.detail}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <label htmlFor="sub-category" className="block text-sm font-medium text-[var(--text-primary)]">
              Category *
            </label>
            <select
              id="sub-category"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setSubcategory('');
              }}
              className="w-full px-4 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
            >
              <option value="">Select a category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {errors.category_id && (
              <p className="text-xs text-rose-500">{errors.category_id}</p>
            )}
          </div>

          {(() => {
            const selectedCat = categories.find((c) => String(c.id) === categoryId);
            if (
              selectedCat &&
              (selectedCat.slug === 'fashion-clothing' ||
                selectedCat.slug === 'shoes-footwear')
            ) {
              return (
                <div className="space-y-1.5">
                  <label htmlFor="sub-subcategory" className="block text-sm font-medium text-[var(--text-primary)]">
                    Subcategory
                  </label>
                  <select
                    id="sub-subcategory"
                    value={subcategory}
                    onChange={(e) => setSubcategory(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                  >
                    <option value="">Select subcategory (optional)</option>
                    <option value="Men's Clothing">Men&apos;s Clothing</option>
                    <option value="Men's Shoes">Men&apos;s Shoes</option>
                    <option value="Women's Clothing">Women&apos;s Clothing</option>
                    <option value="Women's Shoes">Women&apos;s Shoes</option>
                    <option value="Children's Clothing">Children&apos;s Clothing</option>
                    <option value="Children's Shoes">Children&apos;s Shoes</option>
                    <option value="Accessories">Accessories</option>
                    <option value="Other">Other</option>
                  </select>
                  {subcategory === 'Other' && (
                    <input
                      type="text"
                      value={customSubcategory}
                      onChange={(e) => setCustomSubcategory(e.target.value)}
                      placeholder="Specify fashion subcategory"
                      className="w-full mt-2 px-4 py-2 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                    />
                  )}
                </div>
              );
            }
            return null;
          })()}

          <div className="space-y-1.5">
            <label htmlFor="sub-country" className="block text-sm font-medium text-[var(--text-primary)]">
              Country *
            </label>
            <input
              id="sub-country"
              type="text"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="e.g. India, United States, Global"
              className="w-full px-4 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
            />
            {errors.country && <p className="text-xs text-rose-500">{errors.country}</p>}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between">
            <label htmlFor="sub-short" className="block text-sm font-medium text-[var(--text-primary)]">
              Short Description *
            </label>
            <span className="text-xs text-[var(--text-muted)]">{shortDesc.length}/260</span>
          </div>
          <input
            id="sub-short"
            type="text"
            maxLength={260}
            value={shortDesc}
            onChange={(e) => setShortDesc(e.target.value)}
            placeholder="Concise summary shown on discovery cards"
            className="w-full px-4 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
          />
          {errors.short_description && (
            <p className="text-xs text-rose-500">{errors.short_description}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between">
            <label htmlFor="sub-detailed" className="block text-sm font-medium text-[var(--text-primary)]">
              Detailed Description *
            </label>
            <span className="text-xs text-[var(--text-muted)]">{detailedDesc.length}/3000</span>
          </div>
          <textarea
            id="sub-detailed"
            rows={4}
            maxLength={3000}
            value={detailedDesc}
            onChange={(e) => setDetailedDesc(e.target.value)}
            placeholder="Describe what makes this website useful, its offerings, and who it is for..."
            className="w-full px-4 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
          />
          {errors.detailed_description && (
            <p className="text-xs text-rose-500">{errors.detailed_description}</p>
          )}
        </div>

        {/* Logo & Thumbnail Uploads */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="space-y-2">
            <span className="block text-sm font-medium text-[var(--text-primary)]">
              Website Logo (max 3 MB)
            </span>
            <div className="flex items-center gap-4">
              {logoPreview ? (
                <img
                  src={logoPreview}
                  alt="Logo preview"
                  className="w-14 h-14 rounded-xl object-cover border border-[var(--border-subtle)]"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-[var(--bg-secondary)] border border-dashed border-[var(--border-strong)] flex items-center justify-center text-[var(--text-muted)]">
                  <ImageIcon className="w-5 h-5" />
                </div>
              )}
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--border-strong)] cursor-pointer hover:bg-black/5 dark:hover:bg-white/5">
                <Upload className="w-3.5 h-3.5" />
                <span>Choose Logo</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setLogoFile(f);
                      setLogoPreview(URL.createObjectURL(f));
                    }
                  }}
                />
              </label>
            </div>
            {errors.logo && <p className="text-xs text-rose-500">{errors.logo}</p>}
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-medium text-[var(--text-primary)]">
              Website Thumbnail (max 3 MB)
            </span>
            <div className="flex items-center gap-4">
              {thumbPreview ? (
                <img
                  src={thumbPreview}
                  alt="Thumbnail preview"
                  className="w-24 h-14 rounded-xl object-cover border border-[var(--border-subtle)]"
                />
              ) : (
                <div className="w-24 h-14 rounded-xl bg-[var(--bg-secondary)] border border-dashed border-[var(--border-strong)] flex items-center justify-center text-[var(--text-muted)]">
                  <ImageIcon className="w-5 h-5" />
                </div>
              )}
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--border-strong)] cursor-pointer hover:bg-black/5 dark:hover:bg-white/5">
                <Upload className="w-3.5 h-3.5" />
                <span>Choose Thumbnail</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setThumbFile(f);
                      setThumbPreview(URL.createObjectURL(f));
                    }
                  }}
                />
              </label>
            </div>
            {errors.thumbnail && <p className="text-xs text-rose-500">{errors.thumbnail}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <label htmlFor="sub-audience" className="block text-sm font-medium text-[var(--text-primary)]">
              Target Audience
            </label>
            <input
              id="sub-audience"
              type="text"
              maxLength={200}
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              placeholder="e.g. Men's & women's fashion shoppers"
              className="w-full px-4 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sub-features" className="block text-sm font-medium text-[var(--text-primary)]">
              Website Features
            </label>
            <div className="flex gap-2">
              <input
                id="sub-features"
                type="text"
                value={featureInput}
                onChange={(e) => setFeatureInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addFeature();
                  }
                }}
                placeholder="Add feature & press Enter"
                className="flex-1 px-4 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={addFeature}
                className="px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] hover:bg-black/5 dark:hover:bg-white/5"
                aria-label="Add feature"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            {features.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {features.map((feat) => (
                  <span
                    key={feat}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-violet-500/10 text-[var(--accent-primary)]"
                  >
                    {feat}
                    <button
                      type="button"
                      onClick={() => setFeatures(features.filter((f) => f !== feat))}
                      aria-label={`Remove ${feat}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="sub-additional" className="block text-sm font-medium text-[var(--text-primary)]">
            Additional Information
          </label>
          <textarea
            id="sub-additional"
            rows={2}
            maxLength={1500}
            value={additionalInfo}
            onChange={(e) => setAdditionalInfo(e.target.value)}
            placeholder="Shipping regions, pricing model, or helpful notes..."
            className="w-full px-4 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
          />
        </div>

        <div className="flex flex-wrap gap-5 pt-1 text-sm text-[var(--text-secondary)]">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isFreeService}
              onChange={(e) => setIsFreeService(e.target.checked)}
              className="rounded accent-violet-600"
            />
            <span>Free to browse/use</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isOnlineShopping}
              onChange={(e) => setIsOnlineShopping(e.target.checked)}
              className="rounded accent-violet-600"
            />
            <span>Online shopping store</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isInternational}
              onChange={(e) => setIsInternational(e.target.checked)}
              className="rounded accent-violet-600"
            />
            <span>International availability</span>
          </label>
        </div>

        <div className="pt-2 flex items-center justify-between gap-4 flex-wrap border-t border-[var(--border-subtle)]">
          <p className="text-xs text-[var(--text-muted)]">
            All submissions are reviewed by an administrator before going live.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white accent-gradient-bg shadow-md shadow-violet-500/20 hover:opacity-95 disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>{submitting ? 'Submitting...' : 'Submit Website'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
