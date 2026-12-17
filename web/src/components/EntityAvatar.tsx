'use client';

import { useState } from 'react';
import { Building2, User } from 'lucide-react';

const MEDIA_BASE = (process.env.NEXT_PUBLIC_MEDIA_BASE_URL || 'https://sabkadataprod.s3.ap-south-1.amazonaws.com').replace(
  /\/+$/,
  '',
);

function resolveMediaUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/')) return trimmed;
  return `${MEDIA_BASE}/${trimmed.replace(/^\/+/, '')}`;
}

export function EntityAvatar({
  src,
  alt,
  initials,
  variant = 'company',
  size = 44,
}: {
  src?: string | null;
  alt: string;
  initials: string;
  variant?: 'candidate' | 'company';
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveMediaUrl(src);

  if (resolved && !failed) {
    return (
      <div
        className={`entity-avatar-frame ${variant}`}
        style={{ width: size, height: size }}
        title={alt}
      >
        <img
          src={resolved}
          alt={alt}
          onError={() => setFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      </div>
    );
  }

  return (
    <div
      className={`entity-avatar-frame fallback ${variant}`}
      style={{ width: size, height: size }}
      title={alt}
      aria-label={alt}
    >
      {variant === 'candidate' ? (
        <span className="entity-avatar-stack">
          <User size={Math.round(size * 0.42)} />
          <small>{initials}</small>
        </span>
      ) : (
        <span className="entity-avatar-stack">
          <Building2 size={Math.round(size * 0.38)} />
          <small>{initials}</small>
        </span>
      )}
    </div>
  );
}
