import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, ShieldCheck, Star } from 'lucide-react';

export const AboutPage: React.FC = () => (
  <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
    <div className="space-y-3">
      <h1 className="text-3xl sm:text-5xl font-extrabold text-[var(--text-primary)]">
        About LinkSPOT
      </h1>
      <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed">
        LinkSPOT is a community-driven website discovery and rating platform built to help
        people find noteworthy online stores, educational platforms, and digital tools
        across the web.
      </p>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
      {[
        {
          icon: Compass,
          title: 'Human Discovery',
          desc: 'Every website is submitted by real people and reviewed before appearing in public listings.',
        },
        {
          icon: Star,
          title: 'Genuine Ratings',
          desc: 'Community ratings come strictly from authenticated user reviews—never fabricated.',
        },
        {
          icon: ShieldCheck,
          title: 'Transparent Redirects',
          desc: 'Every external link passes through LinkSPOT’s redirect confirmation page.',
        },
      ].map((item) => (
        <div key={item.title} className="surface-card rounded-2xl p-6 space-y-2.5">
          <item.icon className="w-6 h-6 text-[var(--accent-primary)]" />
          <h2 className="font-bold text-[var(--text-primary)]">{item.title}</h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{item.desc}</p>
        </div>
      ))}
    </div>

    <div className="flex gap-3">
      <Link
        to="/explore"
        className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg"
      >
        Explore Websites
      </Link>
      <Link
        to="/submit"
        className="px-5 py-2.5 rounded-xl text-sm font-semibold border border-[var(--border-strong)]"
      >
        Submit a Website
      </Link>
    </div>
  </div>
);
