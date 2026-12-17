'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Code2,
  FolderKanban,
  GraduationCap,
  HeartPulse,
  Megaphone,
  Pause,
  Play,
  ShieldCheck,
  Truck,
  Users,
  Wrench,
} from 'lucide-react';

export interface CategoryItem {
  id: number;
  name: string;
  role_count?: number;
}

const FALLBACK_CATEGORIES: CategoryItem[] = [
  { id: 35, name: 'ACCOUNTING & FINANCE', role_count: 22 },
  { id: 43, name: 'IT & TECHNOLOGY', role_count: 18 },
  { id: 45, name: 'SALES & MARKETING', role_count: 24 },
  { id: 55, name: 'HOSPITAL & HEALTHCARE', role_count: 15 },
  { id: 98, name: 'DRIVERS & DELIVERY', role_count: 12 },
  { id: 42, name: 'HUMAN RESOURCES', role_count: 14 },
  { id: 36, name: 'ADMINISTRATION & OPERATIONS', role_count: 59 },
  { id: 47, name: 'CONSTRUCTION & MANUFACTURING', role_count: 19 },
  { id: 75, name: 'CUSTOMER RELATIONS', role_count: 16 },
  { id: 96, name: 'DIGITAL MARKETING & CONTENT CREATION', role_count: 11 },
];

function formatCategoryTitle(raw: string) {
  return raw
    .replace(/\.+$/g, '')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function getCategoryMeta(name: string) {
  const upper = name.toUpperCase();
  if (upper.includes('ACCOUNT') || upper.includes('FINANCE') || upper.includes('COLLECTION')) {
    return { icon: Calculator, bg: '#f3e8ff', color: '#632e75', query: 'Accountant' };
  }
  if (upper.includes('IT') || upper.includes('GRAPHIC') || upper.includes('VIDEO')) {
    return { icon: Code2, bg: '#ede9fe', color: '#5b21b6', query: 'Developer' };
  }
  if (upper.includes('SALES') || upper.includes('TELECALLER')) {
    return { icon: BarChart3, bg: '#e0f2fe', color: '#0369a1', query: 'Sales' };
  }
  if (upper.includes('DIGITAL') || upper.includes('PUBLIC')) {
    return { icon: Megaphone, bg: '#fef3c7', color: '#b45309', query: 'Marketing' };
  }
  if (upper.includes('HOSPITAL') || upper.includes('HEALTH')) {
    return { icon: HeartPulse, bg: '#fce7f3', color: '#be185d', query: 'Nurse' };
  }
  if (upper.includes('DRIVER') || upper.includes('LOGISTIC') || upper.includes('TRAVEL')) {
    return { icon: Truck, bg: '#ccfbf1', color: '#0f766e', query: 'Driver' };
  }
  if (upper.includes('HUMAN') || upper.includes('CUSTOMER') || upper.includes('MANAGER')) {
    return { icon: Users, bg: '#fef9c3', color: '#854d0e', query: 'HR' };
  }
  if (upper.includes('SAFETY') || upper.includes('SECURITY') || upper.includes('LEGAL')) {
    return { icon: ShieldCheck, bg: '#dcfce7', color: '#166534', query: 'Security' };
  }
  if (upper.includes('TEACH') || upper.includes('ACADEMIC') || upper.includes('TRAIN')) {
    return { icon: GraduationCap, bg: '#e0e7ff', color: '#3730a3', query: 'Teacher' };
  }
  if (upper.includes('ELECTRIC') || upper.includes('TECHNICAL') || upper.includes('CONSTRUCT')) {
    return { icon: Wrench, bg: '#ffedd5', color: '#9a3412', query: 'Technician' };
  }
  if (upper.includes('ADMIN') || upper.includes('OFFICE') || upper.includes('HOTEL') || upper.includes('HOUSE')) {
    return { icon: Briefcase, bg: '#f3e8ff', color: '#6b21a8', query: 'Office' };
  }
  const firstWord = name.split(/[\s&/]+/).find((w) => w.length > 2) || name;
  return { icon: FolderKanban, bg: '#4A277C', color: '#ffffff', query: firstWord };
}

export function CategoryAutoSlider({ categories }: { categories?: CategoryItem[] }) {
  const sourceList = categories && categories.length > 0 ? categories : FALLBACK_CATEGORIES;
  const loopItems = [...sourceList, ...sourceList];

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let carry = 0;

    function tick(now: number) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const el = viewportRef.current;
      if (el && !paused && !hovered) {
        const half = el.scrollWidth / 2;
        if (half > 0) {
          carry += dt * 46;
          if (carry >= 1) {
            const step = Math.floor(carry);
            carry -= step;
            el.scrollLeft += step;
            if (el.scrollLeft >= half) {
              el.scrollLeft -= half;
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    }

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [paused, hovered, sourceList.length]);

  function nudge(direction: -1 | 1) {
    const el = viewportRef.current;
    if (!el) return;
    const half = el.scrollWidth / 2;
    if (direction === -1 && el.scrollLeft <= 10 && half > 0) {
      el.scrollLeft = half;
    }
    el.scrollBy({ left: direction * 300, behavior: 'smooth' });
  }

  return (
    <section className="category-slider-band" aria-label="Job Categories Auto Slider">
      <div
        className="category-slider-dock"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <div className="container category-slider-head">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="hero-pill" style={{ marginBottom: 0, padding: '4px 10px' }}>
              <span className="hero-live-dot" /> LIVE CATEGORIES ({sourceList.length})
            </span>
            <span style={{ fontSize: 13, color: '#d4d4d8', fontWeight: 600 }}>
              Click any category to explore matching jobs
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="category-slider-ctrl"
              onClick={() => nudge(-1)}
              aria-label="Scroll categories left"
              title="Previous"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              className="category-slider-ctrl"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Play category slider' : 'Pause category slider'}
              title={paused ? 'Auto-Slide Play' : 'Pause Auto-Slide'}
            >
              {paused ? <Play size={13} /> : <Pause size={13} />}
            </button>
            <button
              type="button"
              className="category-slider-ctrl"
              onClick={() => nudge(1)}
              aria-label="Scroll categories right"
              title="Next"
            >
              <ChevronRight size={15} />
            </button>
            <Link href="/jobs" className="btn btn-outline" style={{ padding: '6px 12px', fontSize: 12.5 }}>
              All Jobs <ArrowRight size={13} />
            </Link>
          </div>
        </div>

        <div className="category-slider-viewport" ref={viewportRef}>
          <div className="category-slider-track">
            {loopItems.map((cat, idx) => {
              const meta = getCategoryMeta(cat.name);
              const Icon = meta.icon;
              return (
                <Link
                  key={`${cat.id}-${idx}`}
                  href={`/jobs?q=${encodeURIComponent(meta.query)}`}
                  className="category-slide-card"
                >
                  <div className="stat-icon" style={{ width: 38, height: 38, background: meta.bg, color: meta.color }}>
                    <Icon size={17} />
                  </div>
                  <div className="category-slide-title">{formatCategoryTitle(cat.name)}</div>
                  <ArrowRight size={14} className="category-slide-arrow" />
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
