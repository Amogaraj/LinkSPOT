import React from 'react';

interface LegalPageProps {
  title: string;
  summary: string;
}

export const LegalPage: React.FC<LegalPageProps> = ({ title, summary }) => (
  <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-6">
    <h1 className="text-3xl font-extrabold text-[var(--text-primary)]">{title}</h1>
    <div className="surface-card rounded-2xl p-6 space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
      <p>{summary}</p>
      <p>
        LinkSPOT is a website discovery and community review platform. External websites
        listed on LinkSPOT are operated by third parties; listing a website does not imply
        endorsement or guarantee safety.
      </p>
    </div>
  </div>
);
