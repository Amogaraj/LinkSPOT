import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from './Logo';

export const Footer: React.FC = () => {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)] mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-4">
            <Logo />
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-xs">
              A community-driven website discovery and rating platform. Find online stores, tools,
              and platforms worth visiting.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-4">Discover</h3>
            <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
              <li>
                <Link to="/explore" className="hover:text-[var(--accent-primary)] transition-colors">
                  Explore Websites
                </Link>
              </li>
              <li>
                <Link
                  to="/explore?sort=highest_rated"
                  className="hover:text-[var(--accent-primary)] transition-colors"
                >
                  Top Rated
                </Link>
              </li>
              <li>
                <Link
                  to="/explore?sort=recently_added"
                  className="hover:text-[var(--accent-primary)] transition-colors"
                >
                  Recently Added
                </Link>
              </li>
              <li>
                <Link
                  to="/explore?sort=most_reviewed"
                  className="hover:text-[var(--accent-primary)] transition-colors"
                >
                  Most Reviewed
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-4">Community</h3>
            <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
              <li>
                <Link to="/submit" className="hover:text-[var(--accent-primary)] transition-colors">
                  Submit a Website
                </Link>
              </li>
              <li>
                <Link to="/signup" className="hover:text-[var(--accent-primary)] transition-colors">
                  Join LinkSPOT
                </Link>
              </li>
              <li>
                <Link to="/signin" className="hover:text-[var(--accent-primary)] transition-colors">
                  Sign In
                </Link>
              </li>
              <li>
                <Link to="/help" className="hover:text-[var(--accent-primary)] transition-colors">
                  Help Center
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-4">LinkSPOT</h3>
            <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
              <li>
                <Link to="/about" className="hover:text-[var(--accent-primary)] transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-[var(--accent-primary)] transition-colors">
                  Contact
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-[var(--accent-primary)] transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-[var(--accent-primary)] transition-colors">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-[var(--border-subtle)] flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-[var(--text-muted)] text-center md:text-left">
          <p>&copy; {year} LinkSPOT. Built for genuine web discovery.</p>
          <p className="font-medium text-[var(--text-secondary)]">
            Published by Nithish Kumar S and Amogaraj S
          </p>
          <p>External links open via LinkSPOT&apos;s verified redirect confirmation.</p>
        </div>
      </div>
    </footer>
  );
};
