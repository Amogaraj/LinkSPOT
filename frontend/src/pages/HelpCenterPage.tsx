import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const FAQS = [
  {
    q: 'How do I submit a website to LinkSPOT?',
    a: 'Sign in to your account, click "Submit Website" in the top navigation bar, fill out the details and upload a logo or thumbnail, and submit. New listings stay in Pending status until reviewed by an administrator.',
  },
  {
    q: 'Why can’t I set an initial rating when submitting a website?',
    a: 'To keep ratings fair and trustworthy, community ratings are calculated dynamically from genuine reviews submitted by signed-in users.',
  },
  {
    q: 'How does the external redirect confirmation work?',
    a: 'Whenever you click "Visit Website", LinkSPOT takes you to a confirmation screen showing the destination domain and a short safety reminder before redirecting you.',
  },
  {
    q: 'How can I report a broken or misleading website?',
    a: 'Open the website’s details page and click the "Report" button. You can also report inappropriate reviews directly.',
  },
];

export const HelpCenterPage: React.FC = () => {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--text-primary)]">
          Help Center
        </h1>
        <p className="text-sm sm:text-base text-[var(--text-secondary)]">
          Frequently asked questions about discovering, submitting, and reviewing websites on LinkSPOT.
        </p>
      </div>

      <div className="space-y-3">
        {FAQS.map((item, idx) => {
          const open = openIdx === idx;
          return (
            <div key={item.q} className="surface-card rounded-2xl overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenIdx(open ? null : idx)}
                className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-semibold text-sm sm:text-base text-[var(--text-primary)]"
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={`w-4 h-4 shrink-0 transition-transform ${
                    open ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {open && (
                <div className="px-5 pb-4 text-sm text-[var(--text-secondary)] leading-relaxed">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
