import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Loader2, LogIn } from 'lucide-react';
import { signIn } from '@/services/authApi';
import { useAuth } from '@/context/AuthContext';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { useGsapContext } from '@/animations/useGsap';
import { gsap, prefersReducedMotion } from '@/animations/gsapConfig';

export const SignInPage: React.FC = () => {
  const navigate = useNavigate();
  const { setUser } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | undefined>(undefined);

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
    if (!identifier.trim() || !password) {
      setError('Please enter your email or username and password.');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      const res = await signIn({
        identifier: identifier.trim(),
        password,
        remember_me: rememberMe,
      });
      setUser(res.user);
      navigate(res.user.is_owner ? '/owner' : '/profile');
    } catch (err) {
      setError((err as Error).message || 'Invalid credentials.');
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
        <div className="absolute -top-24 right-1/4 w-96 h-96 rounded-full bg-violet-600/15 blur-3xl" />
        <div className="absolute bottom-0 left-1/4 w-96 h-96 rounded-full bg-sky-500/10 blur-3xl" />
      </div>

      <div className="relative w-full max-w-md surface-card rounded-3xl p-7 sm:p-10 shadow-2xl space-y-6">
        <div className="auth-reveal space-y-2 text-center">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--text-primary)]">
            Welcome Back.
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Continue exploring the websites you love.
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-sm text-rose-500">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p>{error}</p>
              {errorCode === 'account_not_found' && (
                <Link
                  to="/signup"
                  className="inline-block font-semibold text-[var(--accent-primary)] underline"
                >
                  Go to Sign Up
                </Link>
              )}
            </div>
          </div>
        )}

        <div className="space-y-3">
          <GoogleAuthButton
            mode="signin"
            label="Continue with Google"
            onError={(msg, code) => {
              setError(msg || null);
              setErrorCode(code);
            }}
            disabled={submitting}
          />
          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[var(--border-subtle)]" />
            <span className="px-3 text-xs uppercase tracking-wider text-[var(--text-muted)]">
              or sign in with email
            </span>
            <div className="flex-grow border-t border-[var(--border-subtle)]" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="auth-reveal space-y-1.5">
            <label htmlFor="signin-identifier" className="block text-sm font-medium text-[var(--text-primary)]">
              Email or Username
            </label>
            <input
              id="signin-identifier"
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="you@example.com or username"
              className="w-full px-4 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          <div className="auth-reveal space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="signin-password" className="block text-sm font-medium text-[var(--text-primary)]">
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
              >
                Forgot Password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="signin-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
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
          </div>

          <label className="auth-reveal flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="rounded accent-violet-600"
            />
            <span>Remember me for 14 days</span>
          </label>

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
              <LogIn className="w-4 h-4" />
            )}
            <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
          </button>
        </form>

        <p className="auth-reveal text-center text-sm text-[var(--text-secondary)]">
          New to LinkSPOT?{' '}
          <Link to="/signup" className="font-semibold text-[var(--accent-primary)] hover:underline">
            Create Account
          </Link>
        </p>
      </div>
    </div>
  );
};
