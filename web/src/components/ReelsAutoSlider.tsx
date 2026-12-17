'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  MapPin,
  Pause,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import { API_BASE } from '@/lib/api';

export interface ReelRecord {
  id: number;
  title: string;
  description?: string | null;
  url?: string | null;
  image?: string | null;
  video_id?: string | null;
  location_name?: string | null;
  target?: string | null;
  type?: string | null;
}

interface NormalizedReel {
  key: string;
  title: string;
  caption: string;
  tag: string;
  location: string;
  duration: string;
  gradient: string;
  imageUrl: string | null;
  externalUrl: string | null;
  youtubeEmbedUrl: string | null;
  directVideoUrl: string | null;
  internalHref: string;
  ctaLabel: string;
}

const BACKEND_ORIGIN = API_BASE.replace(/\/api\/?$/, '');
const MEDIA_BASE = (process.env.NEXT_PUBLIC_MEDIA_BASE_URL || 'https://sabkadataprod.s3.ap-south-1.amazonaws.com').replace(
  /\/+$/,
  '',
);

const CURATED_REELS: NormalizedReel[] = [
  {
    key: 'curated-cv',
    title: 'Build ATS Resume in 60s',
    caption: 'Step-by-step walkthrough of the 6-Step AI CV Builder & PDF templates.',
    tag: 'AI CV Studio',
    location: 'All India',
    duration: '0:45',
    gradient: 'linear-gradient(155deg, #2e1065 0%, #09090d 58%, #365314 100%)',
    imageUrl: null,
    externalUrl: null,
    youtubeEmbedUrl: null,
    directVideoUrl: null,
    internalHref: '/cv-builder',
    ctaLabel: 'Launch CV Builder',
  },
  {
    key: 'curated-match',
    title: '6-Factor AI Job Matching',
    caption: 'See how skills, salary expectations & location score top matches transparently.',
    tag: 'AI Match',
    location: 'Kerala & India',
    duration: '0:38',
    gradient: 'linear-gradient(155deg, #0f172a 0%, #3b0764 55%, #09090d 100%)',
    imageUrl: null,
    externalUrl: null,
    youtubeEmbedUrl: null,
    directVideoUrl: null,
    internalHref: '/jobs',
    ctaLabel: 'Explore Matches',
  },
  {
    key: 'curated-employer',
    title: 'Hire KYC-Verified Talent',
    caption: 'How verified businesses post jobs and shortlist top candidates in minutes.',
    tag: 'Employers',
    location: 'Pan India',
    duration: '0:52',
    gradient: 'linear-gradient(155deg, #134e4a 0%, #111116 60%, #4c1d95 100%)',
    imageUrl: null,
    externalUrl: null,
    youtubeEmbedUrl: null,
    directVideoUrl: null,
    internalHref: '/employer',
    ctaLabel: 'Employer Hub',
  },
  {
    key: 'curated-interview',
    title: 'Ace First-Round Interviews',
    caption: 'Quick checklist to stand out in HR calls and technical screenings.',
    tag: 'Career Tips',
    location: 'Job Seekers',
    duration: '0:41',
    gradient: 'linear-gradient(155deg, #4c1d95 0%, #09090d 62%, #1e293b 100%)',
    imageUrl: null,
    externalUrl: null,
    youtubeEmbedUrl: null,
    directVideoUrl: null,
    internalHref: '/interview-tips',
    ctaLabel: 'Read Interview Tips',
  },
  {
    key: 'curated-verified',
    title: 'Safe & Verified Job Search',
    caption: 'Why every SABKA employer goes through verification before posting roles.',
    tag: 'Safety First',
    location: 'All India',
    duration: '0:35',
    gradient: 'linear-gradient(155deg, #1e1b4b 0%, #09090d 60%, #3f6212 100%)',
    imageUrl: null,
    externalUrl: null,
    youtubeEmbedUrl: null,
    directVideoUrl: null,
    internalHref: '/safety-tips',
    ctaLabel: 'Safety Guidelines',
  },
];

const REEL_PALETTES = [
  'linear-gradient(155deg, #3b0764 0%, #09090d 60%, #365314 100%)',
  'linear-gradient(155deg, #134e4a 0%, #09090d 58%, #581c87 100%)',
  'linear-gradient(155deg, #1e1b4b 0%, #09090d 60%, #701a75 100%)',
  'linear-gradient(155deg, #14532d 0%, #09090d 58%, #4c1d95 100%)',
];

function resolveBackendMedia(raw?: string | null): string | null {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s) || s.startsWith('data:')) return s;
  if (s.startsWith('/uploads/')) return `${BACKEND_ORIGIN}${s}`;
  if (s.startsWith('/')) return s;
  return null;
}

function resolveReelImage(raw?: string | null): string | null {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s) return null;
  const localOrFull = resolveBackendMedia(s);
  if (localOrFull) return localOrFull;
  return `${MEDIA_BASE}/${s.replace(/^\/+/, '')}`;
}

function getYouTubeId(url?: string | null): string | null {
  if (!url) return null;
  const m = String(url).match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/,
  );
  return m?.[1] || null;
}

function getYouTubeEmbedUrl(url?: string | null): string | null {
  const id = getYouTubeId(url);
  return id ? `https://www.youtube.com/embed/${id}?autoplay=1` : null;
}

function isDirectVideoFile(url?: string | null): boolean {
  if (!url) return false;
  return /\.(mp4|webm|mov|m4v|ogg)(?:\?.*)?$/i.test(String(url).trim()) || String(url).startsWith('data:video/');
}

export function ReelsAutoSlider({ reels }: { reels?: ReelRecord[] }) {
  const [liveReels, setLiveReels] = useState<ReelRecord[]>(reels || []);

  useEffect(() => {
    setLiveReels(reels || []);
  }, [reels]);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/jobs/reels`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.items)) {
          setLiveReels(data.items);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const items = useMemo<NormalizedReel[]>(() => {
    const dbMapped: NormalizedReel[] = (liveReels || []).slice(0, 10).map((r, i) => {
      const rawLink = r.url || r.video_id || null;
      const resolvedLink = resolveBackendMedia(rawLink);
      const isExternal = Boolean(resolvedLink && /^https?:\/\//i.test(resolvedLink));
      const ytId = getYouTubeId(resolvedLink);
      const youtubeEmbedUrl = ytId ? `https://www.youtube.com/embed/${ytId}?autoplay=1` : null;
      const directVideoUrl = isDirectVideoFile(resolvedLink) ? resolvedLink : null;
      const imageUrl =
        resolveReelImage(r.image) || (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : null);
      const locShort = r.location_name ? String(r.location_name).split(',')[0].trim() : 'India';
      return {
        key: `db-reel-${r.id}`,
        title: r.title || `SABKA Spotlight #${r.id}`,
        caption:
          r.description && r.description !== r.title
            ? r.description
            : `Regional hiring spotlight & career reel for ${locShort}.`,
        tag: directVideoUrl || youtubeEmbedUrl || isExternal ? 'Video Reel' : 'Featured',
        location: locShort,
        duration: directVideoUrl ? 'Playing' : '0:30',
        gradient: REEL_PALETTES[i % REEL_PALETTES.length],
        imageUrl,
        externalUrl: directVideoUrl ? null : isExternal ? resolvedLink : null,
        youtubeEmbedUrl,
        directVideoUrl,
        internalHref: r.target === 'employer' ? '/employer' : '/jobs',
        ctaLabel: directVideoUrl
          ? 'Browse Matching Jobs'
          : isExternal
            ? 'Watch Original Reel'
            : r.target === 'employer'
              ? 'Employer Hub'
              : 'Browse Jobs',
      };
    });

    const combined = [...dbMapped, ...CURATED_REELS];
    return combined.slice(0, 12);
  }, [liveReels]);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [failedImgs, setFailedImgs] = useState<Record<string, boolean>>({});
  const [activeReel, setActiveReel] = useState<NormalizedReel | null>(null);

  useEffect(() => {
    if (paused || hovered || activeReel || items.length === 0) return;

    const timer = window.setInterval(() => {
      const el = viewportRef.current;
      if (!el) return;
      const firstCard = el.querySelector<HTMLElement>('.reel-card');
      const step = (firstCard?.offsetWidth || 260) + 16;
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 4) return;
      if (el.scrollLeft + step >= maxScroll - 8) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: step, behavior: 'smooth' });
      }
    }, 3200);

    return () => window.clearInterval(timer);
  }, [paused, hovered, activeReel, items.length]);

  useEffect(() => {
    function onEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setActiveReel(null);
    }
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, []);

  function slideBy(dir: -1 | 1) {
    const el = viewportRef.current;
    if (!el) return;
    const firstCard = el.querySelector<HTMLElement>('.reel-card');
    const step = (firstCard?.offsetWidth || 260) + 16;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (dir === 1 && el.scrollLeft >= maxScroll - 8) {
      el.scrollTo({ left: 0, behavior: 'smooth' });
    } else if (dir === -1 && el.scrollLeft <= 8) {
      el.scrollTo({ left: maxScroll, behavior: 'smooth' });
    } else {
      el.scrollBy({ left: dir * step, behavior: 'smooth' });
    }
  }

  return (
    <section className="container section" aria-label="SABKA Reels">
      <div className="section-header">
        <div>
          <span className="hero-pill" style={{ marginBottom: 8 }}>
            <Film size={13} /> SABKA Reels &amp; Highlights
          </span>
          <h2 className="section-title">Quick Career &amp; Hiring Reels</h2>
          <p className="section-sub">Short visual stories on AI resume building, local hiring drives, and job tips</p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="category-slider-ctrl"
            onClick={() => slideBy(-1)}
            aria-label="Previous reel"
            title="Previous Reel"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            className="category-slider-ctrl"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Play reels auto-slider' : 'Pause reels auto-slider'}
            title={paused ? 'Resume Auto-Slide' : 'Pause Auto-Slide'}
          >
            {paused ? <Play size={13} /> : <Pause size={13} />}
          </button>
          <button
            type="button"
            className="category-slider-ctrl"
            onClick={() => slideBy(1)}
            aria-label="Next reel"
            title="Next Reel"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <div
        className="reels-slider-viewport"
        ref={viewportRef}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <div className="reels-slider-track">
          {items.map((reel) => {
            const showPhoto = Boolean(reel.imageUrl && !failedImgs[reel.key]);
            const showCardVideo = Boolean(reel.directVideoUrl);
            return (
              <button
                key={reel.key}
                type="button"
                className="reel-card"
                style={{ background: reel.gradient }}
                onClick={() => setActiveReel(reel)}
              >
                {showCardVideo ? (
                  <video
                    src={reel.directVideoUrl!}
                    poster={showPhoto ? reel.imageUrl! : undefined}
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    className="reel-card-img"
                  />
                ) : (
                  showPhoto && (
                    <img
                      src={reel.imageUrl!}
                      alt={reel.title}
                      className="reel-card-img"
                      onError={() => setFailedImgs((prev) => ({ ...prev, [reel.key]: true }))}
                    />
                  )
                )}
                <div className="reel-card-scrim" />

                <div className="reel-card-top">
                  <span className="reel-tag-pill">
                    <Sparkles size={10} /> {reel.tag}
                  </span>
                  <span className="reel-dur-pill">{reel.duration}</span>
                </div>

                {!showCardVideo ? (
                  <div className="reel-play-center">
                    <span className="reel-play-btn" aria-hidden="true">
                      <Play size={18} fill="currentColor" />
                    </span>
                  </div>
                ) : (
                  <div className="reel-play-center" style={{ opacity: 0.8 }}>
                    <span className="reel-play-btn" aria-hidden="true" title="Click for sound & controls">
                      <Play size={16} fill="currentColor" />
                    </span>
                  </div>
                )}

                <div className="reel-card-bottom">
                  <div className="reel-loc-row">
                    <MapPin size={11} /> <span>{reel.location}</span>
                  </div>
                  <strong className="reel-card-title">{reel.title}</strong>
                  <span className="reel-card-caption">{reel.caption}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {activeReel && (
        <div className="reel-modal-backdrop" role="dialog" aria-modal="true" aria-label={activeReel.title} onClick={() => setActiveReel(null)}>
          <div className="reel-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="reel-modal-stage" style={{ background: activeReel.gradient }}>
              {activeReel.imageUrl && !failedImgs[activeReel.key] && (
                <img
                  src={activeReel.imageUrl}
                  alt={activeReel.title}
                  className="reel-card-img"
                  onError={() => setFailedImgs((prev) => ({ ...prev, [activeReel.key]: true }))}
                />
              )}
              <div className="reel-card-scrim" />
              <div className="reel-modal-top">
                <span className="reel-tag-pill">{activeReel.tag}</span>
                <button
                  type="button"
                  className="floating-close-btn"
                  onClick={() => setActiveReel(null)}
                  aria-label="Close reel preview"
                >
                  <X size={15} />
                </button>
              </div>
              {activeReel.directVideoUrl ? (
                <div style={{ position: 'relative', zIndex: 2, width: '100%', padding: '12px 0' }}>
                  <video
                    src={activeReel.directVideoUrl}
                    poster={activeReel.imageUrl && !failedImgs[activeReel.key] ? activeReel.imageUrl : undefined}
                    controls
                    autoPlay
                    playsInline
                    style={{ width: '100%', maxHeight: 320, borderRadius: 2, border: '2px solid #c4b5fd', background: '#000' }}
                  />
                </div>
              ) : activeReel.youtubeEmbedUrl ? (
                <div style={{ position: 'relative', zIndex: 2, width: '100%', padding: '12px 0' }}>
                  <iframe
                    src={activeReel.youtubeEmbedUrl}
                    title={activeReel.title}
                    allow="autoplay; encrypted-media"
                    allowFullScreen
                    style={{ width: '100%', height: 300, border: '2px solid #c4b5fd', borderRadius: 2, background: '#000' }}
                  />
                </div>
              ) : (
                <div className="reel-modal-center">
                  <div className="reel-play-btn" style={{ width: 58, height: 58 }}>
                    <Film size={24} />
                  </div>
                  <strong style={{ color: '#ffffff', fontSize: 18, textAlign: 'center', marginTop: 12 }}>
                    {activeReel.title}
                  </strong>
                  <p style={{ color: '#e4e4e7', fontSize: 13.5, textAlign: 'center', margin: '6px 0 0', lineHeight: 1.55 }}>
                    {activeReel.caption}
                  </p>
                </div>
              )}
            </div>

            <div className="reel-modal-foot">
              {activeReel.externalUrl ? (
                <a
                  href={activeReel.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                >
                  {activeReel.ctaLabel} <ExternalLink size={14} />
                </a>
              ) : (
                <Link
                  href={activeReel.internalHref}
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  onClick={() => setActiveReel(null)}
                >
                  {activeReel.ctaLabel} <ArrowRight size={14} />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
