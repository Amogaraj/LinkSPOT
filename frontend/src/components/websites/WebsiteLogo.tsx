import React, { useEffect, useState } from 'react';
import { Globe } from 'lucide-react';

interface WebsiteLogoProps {
  src?: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  sm: 'w-10 h-10 rounded-xl text-xs',
  md: 'w-12 h-12 rounded-xl text-sm',
  lg: 'w-16 h-16 sm:w-20 sm:h-20 rounded-2xl text-lg',
};

/**
 * Renders an external/submitted website's own logo with a neutral,
 * consistent placeholder fallback—strictly separated from LinkSpot's brand logo.
 */
export const WebsiteLogo: React.FC<WebsiteLogoProps> = ({
  src,
  name,
  size = 'md',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const sizeClass = SIZE_CLASSES[size];
  const initials = (name || 'WS').slice(0, 2).toUpperCase();

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={`${name} logo`}
        loading="lazy"
        onError={() => setFailed(true)}
        className={`${sizeClass} object-cover border border-[var(--border-subtle)] bg-[var(--bg-secondary)] shrink-0`}
      />
    );
  }

  return (
    <div
      aria-label={`${name} default logo`}
      className={`${sizeClass} bg-[var(--bg-secondary)] border border-[var(--border-strong)] text-[var(--text-secondary)] font-semibold flex flex-col items-center justify-center shrink-0 select-none`}
    >
      <Globe className="w-4 h-4 text-[var(--text-muted)] mb-0.5" aria-hidden="true" />
      <span className="text-[10px] leading-none font-mono">{initials}</span>
    </div>
  );
};
