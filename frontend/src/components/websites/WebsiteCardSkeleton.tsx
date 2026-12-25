import React from 'react';

interface WebsiteCardSkeletonProps {
  viewMode?: 'grid' | 'list';
}

export const WebsiteCardSkeleton: React.FC<WebsiteCardSkeletonProps> = ({
  viewMode = 'grid',
}) => {
  return (
    <div
      className={`surface-card rounded-2xl p-5 animate-pulse ${
        viewMode === 'list' ? 'flex flex-col md:flex-row md:items-center gap-5' : 'space-y-4'
      }`}
    >
      <div className="flex items-center gap-3 flex-1">
        <div className="w-12 h-12 rounded-xl bg-[var(--bg-secondary)] shrink-0" />
        <div className="space-y-2 flex-1">
          <div className="h-4 w-40 rounded bg-[var(--bg-secondary)]" />
          <div className="h-3 w-28 rounded bg-[var(--bg-secondary)]" />
        </div>
      </div>
      <div className="space-y-2 flex-1">
        <div className="h-3 w-full rounded bg-[var(--bg-secondary)]" />
        <div className="h-3 w-3/4 rounded bg-[var(--bg-secondary)]" />
      </div>
      <div className="flex gap-2.5 pt-2">
        <div className="h-9 flex-1 rounded-xl bg-[var(--bg-secondary)]" />
        <div className="h-9 flex-1 rounded-xl bg-[var(--bg-secondary)]" />
      </div>
    </div>
  );
};
