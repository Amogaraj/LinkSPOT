import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { signUp } from '@/services/authApi';
import { useAuth } from '@/context/AuthContext';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { useGsapContext } from '@/animations/useGsap';
import { gsap, prefersReducedMotion } from '@/animations/gsapConfig';

function getPasswordStrength(password: string): {
  score: number;
  label: string;
  color: string;
} {
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (!password) return { score: 0, label: '', color: 'bg-transparent' };
  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-rose-500' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-sky-500' };
  return { score: 4, label: 'Strong', color: 'bg-emerald-500' };
}

export const SignUpPage: React.FC = () => {
  const navigate = useNavigate();
  const { setUser } = useAuth();

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | undefined>(undefined);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  const pageRef = useGsapContext<HTMLDivElement>((_ctx, el) => {
    gsap.fromTo(
      el.querySelectorAll('.auth-reveal'),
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
  }, []);

  const handleBtnHover = (el: HTMLButtonElement, entering: boolean) => {
    if (prefersReducedMotion()) return;
    gsap.to(el, {
      scale: entering ? 1.015 : 1,
      y: entering ? -1 : 0,
      duration: 0.2,
      ease: 'power2.out',
    });
  };

  const handleBtnPress = (el: HTMLButtonElement) => {
    if (prefersReducedMotion()) return;
    gsap.fromTo(el, { scale: 0.98 }, { scale: 1, duration: 0.2, ease: 'back.out(2)' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const localErrors: Record<string, string> = {};
    if (!fullName.trim()) localErrors.full_name = 'Full name is required.';
    if (username.trim().length < 3) localErrors.username = 'Username must be at least 3 characters.';
    if (!email.includes('@')) localErrors.email = 'Enter a valid email address.';
    if (password.length < 8) localErrors.password = 'Password must be at least 8 characters.';
    if (password !== confirmPassword) localErrors.confirm_password = 'Passwords do not match.';
    if (!acceptTerms) localErrors.accept_terms = 'Please accept the Terms and Privacy Policy.';

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    try {
      setSubmitting(true);
      setFieldErrors({});
      setGeneralError(null);
      const res = await signUp({
        full_name: fullName.trim(),
        username: username.trim(),
        email: email.trim(),
        password,
        confirm_password: confirmPassword,
        accept_terms: acceptTerms,
      });
      setUser(res.user);
      setSuccessMsg(res.message);
      setTimeout(() => navigate('/profile'), 1200);
    } catch (err) {
      const typed = err as Error & { errors?: Record<string, string> };
      if (typed.errors) setFieldErrors(typed.errors);
      else setGeneralError(typed.message || 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      ref={pageRef}
      className="relative min-h-[calc(100vh-4.5rem)] flex items-center justify-center px-4 py-14 overflow-hidden"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 left-1/4 w-96 h-96 rounded-full bg-violet-600/15 blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 rounded-full bg-sky-500/10 blur-3xl" />
      </div>

      <div className="relative w-full max-w-lg surface-card rounded-3xl p-7 sm:p-10 shadow-2xl space-y-6">
        <div className="auth-reveal space-y-2 text-center">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-violet-500/10 text-[var(--accent-primary)]">
            <Sparkles className="w-3.5 h-3.5" />
            LinkSPOT Community
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--text-primary)]">
            Join the Discovery.
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Create your account and start discovering websites worth exploring.
          </p>
        </div>

        {generalError && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-sm text-rose-500">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p>{generalError}</p>
              {errorCode === 'account_exists' && (
                <Link
                  to="/signin"
                  className="inline-block font-semibold text-[var(--accent-primary)] underline"
                >
                  Go to Sign In
                </Link>
              )}
            </div>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-sm text-emerald-500">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="space-y-3">
          <GoogleAuthButton
            mode="signup"
            label="Continue with Google"
            onError={(msg, code) => {
              setGeneralError(msg || null);
              setErrorCode(code);
            }}
            disabled={submitting}
          />
          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[var(--border-subtle)]" />
            <span className="px-3 text-xs uppercase tracking-wider text-[var(--text-muted)]">
              or register with email
            </span>
            <div className="flex-grow border-t border-[var(--border-subtle)]" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="auth-reveal space-y-1.5">
            <label htmlFor="signup-fullname" className="block text-sm font-medium text-[var(--text-primary)]">
              Full Name
            </label>
            <input
              id="signup-fullname"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Aarav Sharma"
              className="w-full px-4 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
            />
            {fieldErrors.full_name && (
              <p className="text-xs text-rose-500">{fieldErrors.full_name}</p>
            )}
          </div>

          <div className="auth-reveal grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="signup-username" className="block text-sm font-medium text-[var(--text-primary)]">
                Username
              </label>
              <input
                id="signup-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="aarav_discovers"
                className="w-full px-4 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
              {fieldErrors.username && (
                <p className="text-xs text-rose-500">{fieldErrors.username}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="signup-email" className="block text-sm font-medium text-[var(--text-primary)]">
                Email Address
              </label>
              <input
                id="signup-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
              {fieldErrors.email && (
                <p className="text-xs text-rose-500">{fieldErrors.email}</p>
              )}
            </div>
          </div>

          <div className="auth-reveal space-y-1.5">
            <label htmlFor="signup-password" className="block text-sm font-medium text-[var(--text-primary)]">
              Password
            </label>
            <div className="relative">
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full pl-4 pr-11 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {password && (
              <div className="pt-1 space-y-1">
                <div className="grid grid-cols-4 gap-1.5 h-1.5">
                  {[1, 2, 3, 4].map((step) => (
                    <div
                      key={step}
                      className={`rounded-full transition-all duration-300 ${
                        strength.score >= step ? strength.color : 'bg-[var(--bg-secondary)]'
                      }`}
                    />
                  ))}
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  Strength: <span className="font-medium text-[var(--text-primary)]">{strength.label}</span>
                </p>
              </div>
            )}
            {fieldErrors.password && (
              <p className="text-xs text-rose-500">{fieldErrors.password}</p>
            )}
          </div>

          <div className="auth-reveal space-y-1.5">
            <label htmlFor="signup-confirm" className="block text-sm font-medium text-[var(--text-primary)]">
              Confirm Password
            </label>
            <div className="relative">
              <input
                id="signup-confirm"
                type={showConfirm ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat your password"
                className="w-full pl-4 pr-11 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((s) => !s)}
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {fieldErrors.confirm_password && (
              <p className="text-xs text-rose-500">{fieldErrors.confirm_password}</p>
            )}
          </div>

          <div className="auth-reveal space-y-1">
            <label className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                className="mt-0.5 rounded accent-violet-600"
              />
              <span>
                I agree to the{' '}
                <Link to="/terms" className="text-[var(--accent-primary)] hover:underline">
                  Terms of Service
                </Link>{' '}
                and{' '}
                <Link to="/privacy" className="text-[var(--accent-primary)] hover:underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
            {fieldErrors.accept_terms && (
              <p className="text-xs text-rose-500">{fieldErrors.accept_terms}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            onMouseEnter={(e) => handleBtnHover(e.currentTarget, true)}
            onMouseLeave={(e) => handleBtnHover(e.currentTarget, false)}
            onClick={(e) => handleBtnPress(e.currentTarget)}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl text-sm font-semibold text-white accent-gradient-bg shadow-md shadow-violet-500/20 hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <UserPlus className="w-4 h-4" />
            )}
            <span>{submitting ? 'Creating Account...' : 'Create Account'}</span>
          </button>
        </form>

        <p className="auth-reveal text-center text-sm text-[var(--text-secondary)]">
          Already have an account?{' '}
          <Link to="/signin" className="font-semibold text-[var(--accent-primary)] hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
};
