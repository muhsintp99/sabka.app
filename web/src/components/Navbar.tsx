'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowRight,
  Bell,
  Bookmark,
  Briefcase,
  Building2,
  CalendarCheck2,
  ChevronDown,
  ClipboardCheck,
  FileText,
  HelpCircle,
  LifeBuoy,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { authFetch, clearSession, getStoredToken, getStoredUser, WebSessionUser } from '@/lib/api';

function userInitials(name?: string | null) {
  return (name || 'SB')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

const SUPPORT_POLICY_LINKS = [
  { href: '/support', label: 'Support & Guideline', icon: LifeBuoy },
  { href: '/help', label: 'Help Center', icon: HelpCircle },
  { href: '/terms', label: 'Terms & Conditions', icon: FileText },
  { href: '/privacy-policy', label: 'Privacy Policy', icon: ShieldCheck },
  { href: '/refund-policy', label: 'Refund Policy', icon: FileText },
  { href: '/safety-tips', label: 'Safety Tips', icon: ShieldCheck },
  { href: '/interview-tips', label: 'Interview Tips', icon: Sparkles },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<WebSessionUser | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activityCounts, setActivityCounts] = useState({
    interviews: 0,
    shortlisted: 0,
    applied: 0,
    saved: 0,
  });
  const [activeMyTab, setActiveMyTab] = useState<string>('');
  const [scrolled, setScrolled] = useState(false);
  const [navHidden, setNavHidden] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  const accountRef = useRef<HTMLDivElement | null>(null);
  const lastScrollYRef = useRef(0);
  const openMenusRef = useRef({ drawer: false, account: false });

  useEffect(() => {
    openMenusRef.current = { drawer: drawerOpen, account: accountOpen };
    if (drawerOpen || accountOpen) {
      setNavHidden(false);
    }
  }, [drawerOpen, accountOpen]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('sabka-theme');
      const current =
        saved === 'light' || saved === 'dark'
          ? saved
          : document.documentElement.dataset.theme === 'light'
            ? 'light'
            : 'dark';
      document.documentElement.dataset.theme = current;
      setTheme(current);
    } catch {
      document.documentElement.dataset.theme = 'dark';
    }
  }, []);

  function applyTheme(next: 'dark' | 'light') {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('sabka-theme', next);
    } catch {
      // Ignore storage errors
    }
  }

  useEffect(() => {
    function sync() {
      const tokenExists = Boolean(getStoredToken());
      setHasToken(tokenExists);
      setUser(getStoredUser());
      if (tokenExists) {
        authFetch<{ unreadCount?: number }>('/candidates/notifications')
          .then((res) => setUnreadCount(Number(res?.unreadCount || 0)))
          .catch(() => {});
        authFetch<{ counts?: { interviews?: number; shortlisted?: number; applied?: number; saved?: number } }>(
          '/candidates/activity',
        )
          .then((res) => {
            if (res?.counts) {
              setActivityCounts({
                interviews: Number(res.counts.interviews || 0),
                shortlisted: Number(res.counts.shortlisted || 0),
                applied: Number(res.counts.applied || 0),
                saved: Number(res.counts.saved || 0),
              });
            }
          })
          .catch(() => {});
      } else {
        setUnreadCount(0);
        setActivityCounts({ interviews: 0, shortlisted: 0, applied: 0, saved: 0 });
      }
      if (pathname === '/my-jobs') {
        const sp = new URLSearchParams(window.location.search);
        setActiveMyTab(sp.get('tab') || 'interviews');
      } else {
        setActiveMyTab('');
      }
    }
    sync();
    setDrawerOpen(false);
    setAccountOpen(false);
    setNavHidden(false);
    lastScrollYRef.current = window.scrollY;
    window.addEventListener('sabka-auth-change', sync);
    window.addEventListener('storage', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('sabka-auth-change', sync);
      window.removeEventListener('storage', sync);
      window.removeEventListener('popstate', sync);
    };
  }, [pathname]);

  useEffect(() => {
    lastScrollYRef.current = window.scrollY;
    function onScroll() {
      const currentY = Math.max(0, window.scrollY);
      setScrolled(currentY > 12);

      const delta = currentY - lastScrollYRef.current;
      lastScrollYRef.current = currentY;

      if (openMenusRef.current.drawer || openMenusRef.current.account || currentY <= 90) {
        setNavHidden(false);
      } else if (delta > 6) {
        setNavHidden(true);
      } else if (delta < -4) {
        setNavHidden(false);
      }
    }
    function handleOutside(e: MouseEvent) {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setAccountOpen(false);
        setDrawerOpen(false);
      }
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  function handleLogout() {
    clearSession();
    setHasToken(false);
    setUser(null);
    setUnreadCount(0);
    setAccountOpen(false);
    setDrawerOpen(false);
    router.push('/');
  }

  const isEmployer = Number(user?.roleId) === 2 || String(user?.roleName || '').toLowerCase().includes('employer');
  const displayName = user?.name?.trim() || (user?.mobile ? `+91 ${user.mobile}` : 'My Account');

  const quickMenuItems = [
    {
      key: 'interviews',
      href: '/my-jobs?tab=interviews',
      label: 'Interviews',
      icon: CalendarCheck2,
      count: activityCounts.interviews,
      active: pathname === '/my-jobs' && activeMyTab === 'interviews',
    },
    {
      key: 'shortlisted',
      href: '/my-jobs?tab=shortlisted',
      label: 'Shortlisted',
      icon: ClipboardCheck,
      count: activityCounts.shortlisted,
      active: pathname === '/my-jobs' && activeMyTab === 'shortlisted',
    },
    {
      key: 'applied',
      href: '/my-jobs?tab=applied',
      label: 'Applied Jobs',
      icon: Briefcase,
      count: activityCounts.applied,
      active: pathname === '/my-jobs' && activeMyTab === 'applied',
    },
    {
      key: 'saved',
      href: '/my-jobs?tab=saved',
      label: 'Saved Jobs',
      icon: Bookmark,
      count: activityCounts.saved,
      active: pathname === '/my-jobs' && activeMyTab === 'saved',
    },
  ];

  const navItems = [
    { href: '/', label: 'Home', active: pathname === '/' },
    { href: '/jobs', label: 'Browse Jobs', active: Boolean(pathname?.startsWith('/jobs')) },
    { href: '/cv-builder', label: 'AI CV Builder', active: Boolean(pathname?.startsWith('/cv-builder')) },
    { href: '/about', label: 'About', active: Boolean(pathname?.startsWith('/about')) },
    { href: '/contact', label: 'Contact', active: Boolean(pathname?.startsWith('/contact')) },
  ];

  const accountLinks = hasToken
    ? [
        {
          href: isEmployer ? '/employer' : '/candidate',
          label: isEmployer ? 'Employer Hub' : 'Dashboard',
          icon: Briefcase,
        },
        {
          href: isEmployer ? '/employer' : '/candidate#profile',
          label: 'Profile',
          icon: User,
        },
        {
          href: isEmployer ? '/cv-builder' : '/candidate#my-cvs',
          label: 'My CV',
          icon: FileText,
        },
        {
          href: isEmployer ? '/employer#posted-jobs' : '/candidate#applied-jobs',
          label: isEmployer ? 'Posted Jobs' : 'Applied Jobs',
          icon: Briefcase,
        },
        {
          href: '/notifications',
          label: 'Notification',
          icon: Bell,
          badge: unreadCount,
        },
        {
          href: '/support',
          label: 'Support',
          icon: LifeBuoy,
        },
      ]
    : [
        { href: '/login?role=candidate', label: 'Employee Login', icon: UserCheck },
        { href: '/login?mode=signup&role=candidate', label: 'Employee Sign Up', icon: UserPlus },
        { href: '/login?role=employer', label: 'Employer Login', icon: Building2 },
        { href: '/login?mode=signup&role=employer', label: 'Employer Sign Up', icon: Briefcase },
        { href: '/cv-builder', label: 'AI CV Builder', icon: FileText },
        { href: '/support', label: 'Support', icon: LifeBuoy },
      ];

  if (pathname === '/login') {
    return null;
  }

  return (
    <>
      <header className={`navbar ${scrolled ? 'scrolled' : ''} ${navHidden ? 'nav-hidden' : ''}`}>
        <div className="container navbar-inner">
          <Link href="/" className="logo-wrap">
            <div className="logo-badge" style={{ padding: 0, overflow: 'hidden', borderColor: '#4A277C' }}>
              <img
                src="/logo/logo.jpg"
                alt="SABKA Logo"
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            </div>
            <div>
              <span className="logo" style={{ display: 'block', lineHeight: 1 }}>SABKA</span>
              <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--sub-brand)', letterSpacing: '0.07em' }}>
                Job &amp; More
              </span>
            </div>
          </Link>

          {/* Right Actions: Create AI CV + Sign Up / Sign In + Menu Drawer Icon */}
          <div className="nav-actions">
            <Link href="/cv-builder" className="btn btn-primary nav-cta-desktop" style={{ padding: '8px 15px' }}>
              <Sparkles size={14} /> Create AI CV
            </Link>

            <div className="account-menu-wrap nav-cta-desktop" ref={accountRef}>
              <button
                type="button"
                className={hasToken ? 'nav-user-chip' : 'nav-account-btn'}
                style={hasToken ? { cursor: 'pointer', paddingRight: 11 } : undefined}
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                onClick={() => setAccountOpen((prev) => !prev)}
              >
                {hasToken ? (
                  <>
                    <span className="nav-user-avatar">{userInitials(user?.name)}</span>
                    <span style={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {displayName}
                    </span>
                    {unreadCount > 0 && <span className="nav-unread-dot" aria-label={`${unreadCount} unread notifications`} />}
                  </>
                ) : (
                  <>
                    <User size={14} color="currentColor" />
                    <span>Sign Up / Sign In</span>
                  </>
                )}
                <ChevronDown
                  size={14}
                  style={{
                    transform: accountOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.18s ease',
                    opacity: 0.7,
                  }}
                />
              </button>

              {accountOpen && (
                <div className="account-dropdown" role="menu" aria-label="Account menu">
                  <div className="account-dropdown-head">
                    {hasToken ? (
                      <>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <strong style={{ fontSize: 14 }}>{displayName}</strong>
                          <span className="badge" style={{ fontSize: 11, padding: '2px 8px' }}>
                            {isEmployer ? 'Employer' : 'Job Seeker'}
                          </span>
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>
                          {user?.email || (user?.mobile ? `+91 ${user.mobile}` : 'Signed-in session')}
                        </div>
                      </>
                    ) : (
                      <>
                        <strong style={{ fontSize: 14, display: 'block' }}>SABKA Account</strong>
                        <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                          Sign in with mobile OTP to access your profile, CV, and jobs
                        </span>
                      </>
                    )}
                  </div>

                  {accountLinks.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href + item.label}
                        href={item.href}
                        className="account-dropdown-item"
                        onClick={() => {
                          setAccountOpen(false);
                          if (item.href.startsWith('/login')) {
                            window.dispatchEvent(new CustomEvent('sabka-login-query', { detail: item.href }));
                          }
                        }}
                      >
                        <span className="account-dropdown-left">
                          <Icon size={15} />
                          <span>{item.label}</span>
                        </span>
                        {typeof item.badge === 'number' && item.badge > 0 ? (
                          <span className="salary-pill" style={{ fontSize: 11, padding: '2px 8px' }}>
                            {item.badge}
                          </span>
                        ) : null}
                      </Link>
                    );
                  })}

                  <div className="account-dropdown-divider" />

                  <div className="theme-switch-box" role="group" aria-label="Color theme">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 12.5, fontWeight: 700 }}>
                      {theme === 'dark' ? <Moon size={14} color="var(--primary)" /> : <Sun size={14} color="var(--primary)" />}
                      Theme
                    </span>
                    <div className="theme-switch-pill">
                      <button
                        type="button"
                        className={`theme-switch-opt ${theme === 'dark' ? 'active' : ''}`}
                        onClick={() => applyTheme('dark')}
                        aria-pressed={theme === 'dark'}
                      >
                        <Moon size={12} /> Dark
                      </button>
                      <button
                        type="button"
                        className={`theme-switch-opt ${theme === 'light' ? 'active' : ''}`}
                        onClick={() => applyTheme('light')}
                        aria-pressed={theme === 'light'}
                      >
                        <Sun size={12} /> Light
                      </button>
                    </div>
                  </div>

                  {hasToken && (
                    <>
                      <div className="account-dropdown-divider" />
                      <button
                        type="button"
                        className="account-dropdown-item account-dropdown-danger"
                        onClick={handleLogout}
                      >
                        <span className="account-dropdown-left">
                          <LogOut size={15} />
                          <span>Logout</span>
                        </span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              className={`nav-drawer-trigger ${drawerOpen ? 'active' : ''}`}
              aria-label={drawerOpen ? 'Close menu drawer' : 'Open menu drawer'}
              aria-expanded={drawerOpen}
              onClick={() => {
                setAccountOpen(false);
                setDrawerOpen((o) => !o);
              }}
            >
              {drawerOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>
      </header>

      {/* Smooth Animated Slide-Over Menu Drawer */}
      <div
        className={`nav-drawer-backdrop ${drawerOpen ? 'open' : ''}`}
        aria-hidden={!drawerOpen}
        onClick={() => setDrawerOpen(false)}
      >
        <aside
          className={`nav-drawer-panel ${drawerOpen ? 'open' : ''}`}
          aria-label="Site navigation drawer"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="nav-drawer-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="logo-badge" style={{ width: 36, height: 36, padding: 0, overflow: 'hidden', borderColor: '#4A277C' }}>
                <img
                  src="/logo/logo.jpg"
                  alt="SABKA"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </div>
              <div>
                <strong style={{ fontSize: 15, display: 'block', lineHeight: 1.1 }}>SABKA MENU</strong>
                <span style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 600 }}>Job &amp; More</span>
              </div>
            </div>
            <button
              type="button"
              className="floating-close-btn"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation drawer"
            >
              <X size={16} />
            </button>
          </div>

          <div className="nav-drawer-body">
            {/* Quick Menu */}
            <div className="nav-drawer-section">
              <div className="nav-drawer-label">Quick Menu</div>
              <div className="quick-menu-drawer-grid">
                {quickMenuItems.map((qm) => {
                  const Icon = qm.icon;
                  return (
                    <Link
                      key={`drw-qm-${qm.key}`}
                      href={qm.href}
                      className={`quick-menu-drawer-tile ${qm.active ? 'active' : ''}`}
                      onClick={() => {
                        setActiveMyTab(qm.key);
                        setDrawerOpen(false);
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                        <Icon size={15} />
                        {hasToken && qm.count > 0 ? (
                          <span className="quick-menu-badge">{qm.count}</span>
                        ) : null}
                      </div>
                      <span>{qm.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Primary Menu Links */}
            <div className="nav-drawer-section">
              <div className="nav-drawer-label">Menu</div>
              <nav style={{ display: 'grid', gap: 6 }} aria-label="Primary drawer menu">
                {navItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`nav-drawer-link ${item.active ? 'active' : ''}`}
                    onClick={() => setDrawerOpen(false)}
                  >
                    <span>{item.label}</span>
                    <ArrowRight size={14} />
                  </Link>
                ))}
              </nav>
            </div>

            {/* Quick Account / Mobile Actions */}
            <div className="nav-drawer-section">
              <div className="nav-drawer-label">
                {hasToken ? `${displayName} (${isEmployer ? 'Employer' : 'Job Seeker'})` : 'Account & Access'}
              </div>
              <div style={{ display: 'grid', gap: 6 }}>
                <Link
                  href="/cv-builder"
                  className="btn btn-primary"
                  style={{ justifyContent: 'space-between' }}
                  onClick={() => setDrawerOpen(false)}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                    <Sparkles size={14} /> Create AI CV
                  </span>
                  <ArrowRight size={14} />
                </Link>
                {accountLinks.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={`drw-${item.href}-${item.label}`}
                      href={item.href}
                      className="nav-drawer-sublink"
                      onClick={() => {
                        setDrawerOpen(false);
                        if (item.href.startsWith('/login')) {
                          window.dispatchEvent(new CustomEvent('sabka-login-query', { detail: item.href }));
                        }
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <Icon size={15} />
                        <span>{item.label}</span>
                      </span>
                      {typeof item.badge === 'number' && item.badge > 0 ? (
                        <span className="salary-pill" style={{ fontSize: 11, padding: '2px 8px' }}>
                          {item.badge}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Support, Conditions & Policies Underneath */}
            <div className="nav-drawer-section">
              <div className="nav-drawer-label">Support, Terms &amp; Policies</div>
              <div className="nav-drawer-policy-grid">
                {SUPPORT_POLICY_LINKS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`nav-drawer-sublink ${pathname === item.href ? 'active' : ''}`}
                      onClick={() => setDrawerOpen(false)}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <Icon size={14} />
                        <span>{item.label}</span>
                      </span>
                      <ArrowRight size={13} style={{ opacity: 0.6 }} />
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Appearance Toggle */}
            <div className="theme-switch-box">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 700 }}>
                {theme === 'dark' ? <Moon size={14} color="var(--primary)" /> : <Sun size={14} color="var(--primary)" />}
                Appearance
              </span>
              <div className="theme-switch-pill">
                <button
                  type="button"
                  className={`theme-switch-opt ${theme === 'dark' ? 'active' : ''}`}
                  onClick={() => applyTheme('dark')}
                >
                  <Moon size={12} /> Dark
                </button>
                <button
                  type="button"
                  className={`theme-switch-opt ${theme === 'light' ? 'active' : ''}`}
                  onClick={() => applyTheme('light')}
                >
                  <Sun size={12} /> Light
                </button>
              </div>
            </div>

            {hasToken && (
              <button
                type="button"
                onClick={handleLogout}
                className="btn btn-outline"
                style={{ width: '100%', color: 'var(--danger-ink)' }}
              >
                <LogOut size={14} /> Logout
              </button>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
