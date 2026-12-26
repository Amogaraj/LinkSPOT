import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LogOut,
  Menu,
  Moon,
  PlusCircle,
  Shield,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { Logo } from './Logo';
import { SignOutConfirmModal } from '@/components/auth/SignOutConfirmModal';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { animateMobileMenu } from '@/animations/presets';
import { gsap, prefersReducedMotion } from '@/animations/gsapConfig';

export const Navbar: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (prefersReducedMotion() || !navRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.nav-stagger',
        { y: -8, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.4,
          stagger: 0.035,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        }
      );
    }, navRef.current);
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (mobileOpen && mobileMenuRef.current) animateMobileMenu(mobileMenuRef.current, true);
  }, [mobileOpen]);

  const handleConfirmLogout = async () => {
    await logout();
    setSignOutOpen(false);
    setMobileOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
      isActive
        ? 'text-[var(--accent-primary)] bg-violet-500/10'
        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/5'
    }`;

  const isOwner = Boolean(
    user?.is_owner &&
      (user?.role === 'primary_owner' || user?.role === 'secondary_owner')
  );
  const initials = (user?.profile.full_name || user?.username || 'U')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header
      ref={navRef}
      className="sticky top-0 z-[var(--z-navbar)] glass-nav w-full"
      style={{ minHeight: 'var(--nav-height)' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[4.5rem] flex items-center justify-between gap-4">
        <div className="flex items-center gap-5 flex-1 min-w-0">
          <div className="nav-stagger shrink-0">
            <Logo />
          </div>

          <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/explore" className={navLinkClass}>
              Explore
            </NavLink>

            {!user && (
              <NavLink to="/about" className={navLinkClass}>
                About
              </NavLink>
            )}

            {user && !isOwner && (
              <>
                <NavLink to="/submit" className={navLinkClass}>
                  Submit Website
                </NavLink>
                <NavLink to="/profile" className={navLinkClass}>
                  Profile
                </NavLink>
              </>
            )}

            {isOwner && (
              <>
                <NavLink to="/owner" className={navLinkClass}>
                  Owner Dashboard
                </NavLink>
                <NavLink to="/profile" className={navLinkClass}>
                  Profile
                </NavLink>
              </>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="p-2 rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {!user ? (
            <div className="hidden lg:flex items-center gap-2">
              <Link
                to="/signin"
                className="px-3.5 py-2 rounded-xl text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
              >
                Sign In
              </Link>
              <Link
                to="/signup"
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white accent-gradient-bg shadow-sm hover:opacity-95 transition-opacity whitespace-nowrap"
              >
                Sign Up
              </Link>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2.5">
              <Link
                to="/profile"
                aria-label="Open Profile"
                className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] transition-colors"
              >
                {user.profile.avatar_url ? (
                  <img
                    src={user.profile.avatar_url}
                    alt={user.username}
                    className="w-7 h-7 rounded-lg object-cover shrink-0"
                  />
                ) : (
                  <span className="w-7 h-7 rounded-lg accent-gradient-bg text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {initials}
                  </span>
                )}
                <span className="text-sm font-medium text-[var(--text-primary)] max-w-[110px] truncate">
                  {user.profile.full_name || user.username}
                </span>
              </Link>

              <button
                type="button"
                onClick={() => setSignOutOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium border border-[var(--border-strong)] text-[var(--text-primary)] hover:text-rose-500 hover:border-rose-500/40 transition-colors whitespace-nowrap cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="lg:hidden p-2 rounded-xl border border-[var(--border-subtle)] text-[var(--text-primary)]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div
          ref={mobileMenuRef}
          className="lg:hidden border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-4 space-y-3 z-[var(--z-drawer)]"
        >
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            <NavLink to="/" end onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/explore" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Explore
            </NavLink>

            {!user && (
              <NavLink to="/about" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                About
              </NavLink>
            )}

            {user && !isOwner && (
              <>
                <NavLink to="/submit" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                  <span className="inline-flex items-center gap-2">
                    <PlusCircle className="w-4 h-4" /> Submit Website
                  </span>
                </NavLink>
                <NavLink to="/profile" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                  <span className="inline-flex items-center gap-2">
                    <UserIcon className="w-4 h-4" /> Profile
                  </span>
                </NavLink>
              </>
            )}

            {isOwner && (
              <>
                <NavLink to="/owner" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                  <span className="inline-flex items-center gap-2">
                    <Shield className="w-4 h-4" /> Owner Dashboard
                  </span>
                </NavLink>
                <NavLink to="/profile" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                  <span className="inline-flex items-center gap-2">
                    <UserIcon className="w-4 h-4" /> Profile
                  </span>
                </NavLink>
              </>
            )}
          </nav>

          {user ? (
            <div className="pt-3 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setSignOutOpen(true);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-sm text-rose-500 font-medium inline-flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" /> Sign Out
              </button>
            </div>
          ) : (
            <div className="pt-3 border-t border-[var(--border-subtle)] grid grid-cols-2 gap-2">
              <Link
                to="/signin"
                onClick={() => setMobileOpen(false)}
                className="text-center px-4 py-2.5 rounded-xl text-sm font-medium border border-[var(--border-strong)] text-[var(--text-primary)]"
              >
                Sign In
              </Link>
              <Link
                to="/signup"
                onClick={() => setMobileOpen(false)}
                className="text-center px-4 py-2.5 rounded-xl text-sm font-medium text-white accent-gradient-bg"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>
      )}

      <SignOutConfirmModal
        open={signOutOpen}
        onCancel={() => setSignOutOpen(false)}
        onConfirm={handleConfirmLogout}
      />
    </header>
  );
};
