'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Bookmark, Briefcase, CalendarCheck2, ClipboardCheck } from 'lucide-react';
import { authFetch, getStoredToken } from '@/lib/api';

const ITEMS = [
  { key: 'interviews', href: '/my-jobs?tab=interviews', label: 'Interviews', icon: CalendarCheck2 },
  { key: 'shortlisted', href: '/my-jobs?tab=shortlisted', label: 'Shortlisted', icon: ClipboardCheck },
  { key: 'applied', href: '/my-jobs?tab=applied', label: 'Applied Jobs', icon: Briefcase },
  { key: 'saved', href: '/my-jobs?tab=saved', label: 'Saved Jobs', icon: Bookmark },
] as const;

export function HeroQuickMenu() {
  const [hasToken, setHasToken] = useState(false);
  const [counts, setCounts] = useState<Record<string, number>>({
    interviews: 0,
    shortlisted: 0,
    applied: 0,
    saved: 0,
  });

  useEffect(() => {
    function sync() {
      const tok = Boolean(getStoredToken());
      setHasToken(tok);
      if (!tok) {
        setCounts({ interviews: 0, shortlisted: 0, applied: 0, saved: 0 });
        return;
      }
      authFetch<{ counts?: Record<string, number> }>('/candidates/activity')
        .then((res) => {
          if (res?.counts) {
            setCounts({
              interviews: Number(res.counts.interviews || 0),
              shortlisted: Number(res.counts.shortlisted || 0),
              applied: Number(res.counts.applied || 0),
              saved: Number(res.counts.saved || 0),
            });
          }
        })
        .catch(() => {});
    }
    sync();
    window.addEventListener('sabka-auth-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('sabka-auth-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return (
    <div className="hero-quick-menu" aria-label="Quick Menu">
      <div className="hero-quick-head">
        <span>Quick Menu</span>
        <Link href="/my-jobs" className="hero-quick-all">
          Activity Hub <ArrowRight size={12} />
        </Link>
      </div>
      <div className="hero-quick-grid">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const cnt = counts[item.key] || 0;
          return (
            <Link key={item.key} href={item.href} className="hero-quick-tile">
              <div className="hero-quick-tile-top">
                <span className="hero-quick-icon">
                  <Icon size={14} />
                </span>
                {hasToken && cnt > 0 ? <span className="quick-menu-badge">{cnt}</span> : <ArrowRight size={13} opacity={0.7} />}
              </div>
              <span className="hero-quick-label">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
