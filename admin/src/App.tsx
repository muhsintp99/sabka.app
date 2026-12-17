import { FormEvent, useEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  Bell,
  Briefcase,
  Building2,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  CreditCard,
  FileWarning,
  Film,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareWarning,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  Tags,
  User,
  Users,
  X,
} from 'lucide-react';
import { apiFetch, getToken, setToken } from './api';
import { ProfilePage, SettingsPage } from './components/AccountPages';
import { BillingPage } from './components/BillingPage';
import { DirectoryPage } from './components/DirectoryPage';
import { EntityDetailPage } from './components/EntityDetailPage';
import { AuditsPage } from './components/GovernancePages';
import { LoginView } from './components/LoginView';
import { MatchingPage, MatchingRuleForm } from './components/MatchingPage';
import { AdminReelPayload, ReelsPage } from './components/ReelsPage';
import { formatNotifTime, notifCategoryIcon, NotificationsPage } from './components/NotificationsPage';
import { ReportsPage, ReportSubTab } from './components/ReportsPage';
import { RolesPage, StaffPage } from './components/StaffRolesPages';
import { TaxonomiesPage, TaxSubTab } from './components/TaxonomiesPage';
import { AdminNotification, AdminUser, HealthStatus, TabKey } from './types';

const VALID_TABS: TabKey[] = [
  'overview',
  'notifications',
  'employers',
  'jobs',
  'candidates',
  'reports',
  'grievances',
  'matching',
  'reels',
  'taxonomies',
  'staff',
  'roles',
  'billing',
  'audits',
  'settings',
  'profile',
];

function isSuperAdminUser(u?: Pick<AdminUser, 'roleId' | 'roleName' | 'isSuperAdmin'> | null): boolean {
  if (!u) return false;
  if (u.isSuperAdmin) return true;
  const normalized = String(u.roleName || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
  return Number(u.roleId) === 1 || normalized === 'superadmin';
}

function normalizeAdminUser(raw: any): AdminUser {
  const roleId = Number(raw?.roleId ?? raw?.role_id ?? 0);
  const roleName = raw?.roleName ?? raw?.role_name ?? 'Admin';
  const normalized = String(roleName).trim().toLowerCase().replace(/[\s_-]+/g, '');
  const isSuperAdmin = Boolean(raw?.isSuperAdmin) || roleId === 1 || normalized === 'superadmin';
  return {
    sub: Number(raw?.sub ?? raw?.id ?? 0),
    name: raw?.name || 'Admin',
    email: raw?.email ?? null,
    mobile: raw?.mobile ?? null,
    roleId,
    roleName,
    roleType: raw?.roleType ?? raw?.role_type ?? 'private',
    isAdmin: Boolean(raw?.isAdmin),
    isSuperAdmin,
    permissions: Array.isArray(raw?.permissions) ? raw.permissions : [],
  };
}

function parseRouteState(pathname: string): {
  tab: TabKey;
  reportSubTab: ReportSubTab;
  taxSubTab: TaxSubTab;
  detailId: number | null;
} {
  const segments = pathname.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  const rawSection = segments[0] || 'overview';
  const rawSub = segments[1] || '';
  const tab: TabKey = VALID_TABS.includes(rawSection as TabKey) ? (rawSection as TabKey) : 'overview';

  const detailId =
    (tab === 'employers' || tab === 'jobs' || tab === 'candidates') && /^\d+$/.test(rawSub)
      ? Number(rawSub)
      : null;

  const reportSubTab: ReportSubTab =
    tab === 'reports' && (rawSub === 'jobs' || rawSub === 'candidates' || rawSub === 'grievances') ? rawSub : 'jobs';

  const taxSubTab: TaxSubTab =
    tab === 'taxonomies'
      ? rawSub === 'categories'
        ? 'categories'
        : rawSub === 'industries'
          ? 'industries'
          : rawSub === 'job-roles' || rawSub === 'job_roles'
            ? 'job_roles'
            : 'skills'
      : 'skills';

  return { tab, reportSubTab, taxSubTab, detailId };
}

function buildSubRoute(parentKey: TabKey, subKey: string): string {
  if (parentKey === 'staff' && subKey === 'role') return '/roles';
  if (parentKey === 'staff' && subKey === 'staff') return '/staff';
  if (subKey === 'all') return `/${parentKey}`;
  if (parentKey === 'taxonomies' && subKey === 'job_roles') return '/taxonomies/job-roles';
  return `/${parentKey}/${subKey}`;
}

function statusBadgeClass(status: string) {
  if (status === 'active' || status === 'resolved') return 'badge badge-active';
  if (status?.includes('pending') || status === 'open' || status === 'suspended') return 'badge badge-pending';
  if (status === 'blocked' || status === 'rejected' || status === 'cancelled') return 'badge badge-danger';
  return 'badge badge-neutral';
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('sabka_admin_theme') as 'dark' | 'light') || 'dark';
  });

  const [user, setUser] = useState<AdminUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [loginError, setLoginError] = useState('');

  const { tab, reportSubTab, taxSubTab, detailId } = parseRouteState(location.pathname);
  const urlSearchParams = new URLSearchParams(location.search);
  const statusFilter = urlSearchParams.get('status') || 'all';
  const appliedSearch = urlSearchParams.get('q') || '';
  const currentPage = Math.max(1, Number(urlSearchParams.get('page') || '1') || 1);
  const rawLimit = Number(urlSearchParams.get('limit') || '15');
  const currentLimit = rawLimit === 50 || rawLimit === 100 ? rawLimit : 15;

  const [openMenuKey, setOpenMenuKey] = useState<string | null>(() => {
    if (tab === 'roles') return 'staff';
    return tab === 'reports' || tab === 'taxonomies' || tab === 'staff' ? tab : null;
  });
  const [hoverFlyout, setHoverFlyout] = useState<{
    key: TabKey;
    label: string;
    badge?: number;
    subItems?: { key: string; label: string }[];
    top: number;
    left: number;
  } | null>(null);
  const flyoutTimerRef = useRef<number | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('sabka_admin_sidebar_collapsed') === 'true';
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [health, setHealth] = useState<HealthStatus | null>(null);

  const [kpis, setKpis] = useState<any>(null);
  const [employersState, setEmployersState] = useState({ items: [] as any[], total: 0, page: 1 });
  const [jobsState, setJobsState] = useState({ items: [] as any[], total: 0, page: 1 });
  const [candidatesState, setCandidatesState] = useState({ items: [] as any[], total: 0, page: 1 });
  const [matchingRules, setMatchingRules] = useState<any>(null);
  const [reelsItems, setReelsItems] = useState<any[] | null>(null);
  const [taxonomies, setTaxonomies] = useState<any>(null);
  const [reports, setReports] = useState<any>(null);
  const [staff, setStaff] = useState<any>(null);
  const [billing, setBilling] = useState<any>(null);
  const [audits, setAudits] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [readNotifIds, setReadNotifIds] = useState<string[]>([]);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);
  const notifMenuRef = useRef<HTMLDivElement | null>(null);

  const [searchQ, setSearchQ] = useState(appliedSearch);
  const [menuSearch, setMenuSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  const [detailRefreshKey, setDetailRefreshKey] = useState(0);

  const [matchJobId, setMatchJobId] = useState('57105');
  const [matchPreview, setMatchPreview] = useState<any>(null);
  const [matchLoading, setMatchLoading] = useState(false);

  const [ruleForm, setRuleForm] = useState<MatchingRuleForm>({
    versionName: 'v1.1-custom',
    skills: 35,
    experience: 20,
    qualifications: 15,
    location: 10,
    salary: 10,
    preferences: 10,
    hardRules: {
      enforce_mandatory_skills: true,
      enforce_licenses: true,
      enforce_salary_cap: false,
      min_match_threshold: 0,
      auto_reject_below_threshold: false,
    },
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('sabka_admin_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('sabka_admin_sidebar_collapsed', String(sidebarCollapsed));
    setHoverFlyout(null);
  }, [sidebarCollapsed]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
      if (notifMenuRef.current && !notifMenuRef.current.contains(e.target as Node)) {
        setNotifMenuOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setUserMenuOpen(false);
        setNotifMenuOpen(false);
        setHoverFlyout(null);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  useEffect(() => {
    setSearchQ(appliedSearch);
  }, [appliedSearch, tab]);

  useEffect(() => {
    if (tab === 'roles') {
      setOpenMenuKey('staff');
    } else if (tab === 'reports' || tab === 'taxonomies' || tab === 'staff') {
      setOpenMenuKey(tab);
    } else {
      setOpenMenuKey(null);
    }
  }, [tab]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }
    apiFetch<any>('/auth/me')
      .then((me) => {
        const normalized = normalizeAdminUser(me);
        if (normalized.isAdmin) setUser(normalized);
        else setToken(null);
      })
      .catch(() => setToken(null))
      .finally(() => setAuthChecking(false));
  }, []);

  const userId = user?.sub;

  function fetchNotifications() {
    apiFetch<{ items?: AdminNotification[] }>('/admin/notifications')
      .then((res) => setNotifications(res.items || []))
      .catch(() => {});
  }

  useEffect(() => {
    if (!userId) return;
    try {
      const saved = JSON.parse(localStorage.getItem(`sabka_admin_read_notifs_${userId}`) || '[]');
      setReadNotifIds(Array.isArray(saved) ? saved : []);
    } catch {
      setReadNotifIds([]);
    }
    apiFetch<HealthStatus>('/health').then(setHealth).catch(() => setHealth(null));
    apiFetch('/admin/kpis').then(setKpis).catch(() => {});
    fetchNotifications();
  }, [userId]);

  useEffect(() => {
    if (!userId || detailId !== null) return;
    loadTabData(tab, currentPage, appliedSearch, currentLimit);
  }, [userId, tab, detailId, statusFilter, currentPage, appliedSearch, currentLimit]);

  async function loadTabData(current: TabKey, page = 1, overrideQ?: string, overrideLimit?: number) {
    setBusy(true);
    setNotice(null);
    const activeQ = overrideQ !== undefined ? overrideQ : appliedSearch;
    const activeLimit = overrideLimit !== undefined ? overrideLimit : currentLimit;
    try {
      if (current === 'overview') {
        const [k, h] = await Promise.all([apiFetch('/admin/kpis'), apiFetch<HealthStatus>('/health')]);
        setKpis(k);
        setHealth(h);
      } else if (current === 'employers') {
        const res = await apiFetch(
          `/admin/employers?status=${encodeURIComponent(statusFilter)}&q=${encodeURIComponent(activeQ)}&page=${page}&limit=${activeLimit}`,
        );
        setEmployersState({ items: res.items || [], total: res.total || 0, page });
      } else if (current === 'jobs') {
        const res = await apiFetch(
          `/admin/jobs?status=${encodeURIComponent(statusFilter)}&q=${encodeURIComponent(activeQ)}&page=${page}&limit=${activeLimit}`,
        );
        setJobsState({ items: res.items || [], total: res.total || 0, page });
      } else if (current === 'candidates') {
        const res = await apiFetch(
          `/admin/candidates?status=${encodeURIComponent(statusFilter)}&q=${encodeURIComponent(activeQ)}&page=${page}&limit=${activeLimit}`,
        );
        setCandidatesState({ items: res.items || [], total: res.total || 0, page });
      } else if (current === 'matching') {
        setMatchingRules(await apiFetch('/admin/matching-rules'));
      } else if (current === 'reels') {
        const res = await apiFetch<{ items?: any[] }>('/admin/reels');
        setReelsItems(res.items || []);
      } else if (current === 'taxonomies') {
        setTaxonomies(await apiFetch('/admin/taxonomies'));
      } else if (current === 'reports' || current === 'grievances') {
        setReports(await apiFetch('/admin/reports'));
      } else if (current === 'staff') {
        if (!isSuperAdminUser(user)) {
          setNotice({ kind: 'error', text: 'Staff Directory is only visible to Super Admin accounts.' });
          navigate('/overview', { replace: true });
          return;
        }
        setStaff(await apiFetch('/admin/staff'));
      } else if (current === 'roles') {
        setStaff(await apiFetch(isSuperAdminUser(user) ? '/admin/staff' : '/admin/roles'));
      } else if (current === 'billing') {
        setBilling(await apiFetch('/admin/subscriptions'));
      } else if (current === 'audits') {
        setAudits(await apiFetch('/admin/audit-logs'));
      } else if (current === 'notifications') {
        const res = await apiFetch<{ items?: AdminNotification[] }>('/admin/notifications');
        setNotifications(res.items || []);
      } else if (current === 'settings') {
        setHealth(await apiFetch<HealthStatus>('/health'));
      } else if (current === 'profile') {
        const [me, h] = await Promise.all([apiFetch<any>('/auth/me'), apiFetch<HealthStatus>('/health')]);
        const normalized = normalizeAdminUser(me);
        if (normalized.isAdmin) setUser(normalized);
        setHealth(h);
      }
    } catch (err: any) {
      setNotice({ kind: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleLogin(email: string, password: string) {
    setLoginError('');
    try {
      const res = await apiFetch('/auth/admin/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(res.accessToken);
      setUser(normalizeAdminUser(res.user));
      if (location.pathname === '/login') {
        navigate('/overview', { replace: true });
      }
    } catch (err: any) {
      setLoginError(err.message || 'Login failed');
    }
  }

  function logout() {
    setToken(null);
    setUser(null);
    navigate('/login', { replace: true });
  }

  function clearFlyoutTimer() {
    if (flyoutTimerRef.current !== null) {
      window.clearTimeout(flyoutTimerRef.current);
      flyoutTimerRef.current = null;
    }
  }

  function scheduleFlyoutClose() {
    clearFlyoutTimer();
    flyoutTimerRef.current = window.setTimeout(() => {
      setHoverFlyout(null);
    }, 140);
  }

  function switchTab(nextTab: TabKey, nextStatus = 'all', presetSearch = '', keepClosed = false) {
    clearFlyoutTimer();
    setHoverFlyout(null);
    setMobileMenuOpen(false);
    const hasDropdown = nextTab === 'reports' || nextTab === 'taxonomies' || nextTab === 'staff';
    if (!hasDropdown) {
      setOpenMenuKey(null);
    } else if (!keepClosed) {
      setOpenMenuKey(nextTab);
    }

    const params = new URLSearchParams();
    if (nextStatus && nextStatus !== 'all') params.set('status', nextStatus);
    if (presetSearch) params.set('q', presetSearch);
    const qs = params.toString();
    navigate(qs ? `/${nextTab}?${qs}` : `/${nextTab}`);
  }

  function updateDirectoryQuery(patch: { status?: string; q?: string; page?: number; limit?: number }) {
    const nextStatus = patch.status ?? statusFilter;
    const nextQ = patch.q ?? appliedSearch;
    const nextPage = patch.page ?? currentPage;
    const nextLimit = patch.limit ?? currentLimit;
    const params = new URLSearchParams();
    if (nextStatus && nextStatus !== 'all') params.set('status', nextStatus);
    if (nextQ.trim()) params.set('q', nextQ.trim());
    if (nextPage > 1) params.set('page', String(nextPage));
    if (nextLimit !== 15) params.set('limit', String(nextLimit));
    const qs = params.toString();
    navigate(qs ? `/${tab}?${qs}` : `/${tab}`);
  }

  async function updateEntityStatus(
    type: 'employer' | 'job' | 'candidate',
    id: number,
    status: string,
    reason?: string,
  ) {
    const endpoint =
      type === 'employer'
        ? `/admin/employers/${id}/status`
        : type === 'job'
          ? `/admin/jobs/${id}/status`
          : `/admin/candidates/${id}/status`;

    await apiFetch(endpoint, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    });
    setNotice({ kind: 'info', text: `${type} #${id} updated to "${status}".` });
    const currentPage =
      type === 'employer' ? employersState.page : type === 'job' ? jobsState.page : candidatesState.page;
    loadTabData(tab, currentPage);
    apiFetch('/admin/kpis').then(setKpis).catch(() => {});
    fetchNotifications();
  }

  async function resolveReport(kind: 'job' | 'candidate' | 'grievance', id: number) {
    await apiFetch(`/admin/reports/${kind}/${id}/resolve`, { method: 'PATCH' });
    setNotice({ kind: 'info', text: `Marked ${kind} report #${id} as resolved.` });
    loadTabData('reports');
    apiFetch('/admin/kpis').then(setKpis).catch(() => {});
    fetchNotifications();
  }

  function persistReadNotifs(next: string[]) {
    setReadNotifIds(next);
    if (userId) {
      localStorage.setItem(`sabka_admin_read_notifs_${userId}`, JSON.stringify(next.slice(-200)));
    }
  }

  function markNotifRead(id: string) {
    if (!readNotifIds.includes(id)) {
      persistReadNotifs([...readNotifIds, id]);
    }
  }

  function markAllNotifsRead() {
    const merged = Array.from(new Set([...readNotifIds, ...notifications.map((n) => n.id)]));
    persistReadNotifs(merged);
  }

  function openNotificationTarget(item: AdminNotification) {
    markNotifRead(item.id);
    setNotifMenuOpen(false);
    setMobileMenuOpen(false);
    navigate(item.route);
  }

  async function createStaffMember(payload: {
    name: string;
    email: string;
    mobile: string;
    password: string;
    roleId: number;
    status: string;
  }) {
    await apiFetch('/admin/staff', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setNotice({ kind: 'info', text: `Staff member "${payload.name.trim()}" created successfully.` });
    loadTabData('staff');
    fetchNotifications();
  }

  async function updateStaffMember(
    staffId: number,
    payload: { name: string; email: string; mobile: string; roleId: number; status: string; password?: string },
  ) {
    await apiFetch(`/admin/staff/${staffId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    setNotice({ kind: 'info', text: `Staff member "${payload.name.trim()}" updated.` });
    loadTabData('staff');
    fetchNotifications();
  }

  async function updateStaffMemberStatus(staffId: number, status: 'active' | 'suspended' | 'blocked') {
    await apiFetch(`/admin/staff/${staffId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    setNotice({ kind: 'info', text: `Staff #${staffId} status updated to "${status}".` });
    loadTabData('staff');
    fetchNotifications();
  }

  async function deleteStaffMember(staffId: number) {
    await apiFetch(`/admin/staff/${staffId}`, { method: 'DELETE' });
    setNotice({ kind: 'info', text: `Staff #${staffId} deleted.` });
    loadTabData('staff');
    fetchNotifications();
  }

  async function createStaffRole(payload: { name: string; status: string; permissions: string[] }) {
    await apiFetch('/admin/roles', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setNotice({ kind: 'info', text: `Role "${payload.name.trim()}" created.` });
    loadTabData('roles');
  }

  async function updateStaffRole(roleId: number, payload: { name: string; status: string; permissions: string[] }) {
    await apiFetch(`/admin/roles/${roleId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    setNotice({ kind: 'info', text: `Role "${payload.name.trim()}" updated.` });
    loadTabData('roles');
  }

  async function updateStaffRoleStatus(roleId: number, status: 'active' | 'suspended' | 'inactive') {
    await apiFetch(`/admin/roles/${roleId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    setNotice({ kind: 'info', text: `Role #${roleId} status updated to "${status}".` });
    loadTabData('roles');
  }

  async function deleteStaffRole(roleId: number) {
    await apiFetch(`/admin/roles/${roleId}`, { method: 'DELETE' });
    setNotice({ kind: 'info', text: `Role #${roleId} deleted.` });
    loadTabData('roles');
  }

  async function runMatchPreview(e: FormEvent) {
    e.preventDefault();
    if (!matchJobId.trim()) return;
    setMatchLoading(true);
    try {
      const data = await apiFetch(`/matching/jobs/${Number(matchJobId)}/candidates?limit=4`);
      setMatchPreview(data);
    } catch (err: any) {
      setNotice({ kind: 'error', text: err.message });
    } finally {
      setMatchLoading(false);
    }
  }

  async function saveMatchingRule(form: MatchingRuleForm) {
    setNotice(null);
    await apiFetch('/admin/matching-rules', {
      method: 'POST',
      body: JSON.stringify(form),
    });
    setNotice({ kind: 'info', text: `Matching rule "${form.versionName.trim()}" saved and activated.` });
    await loadTabData('matching');
  }

  async function activateMatchingRule(id: number, versionName: string) {
    setNotice(null);
    await apiFetch(`/admin/matching-rules/${id}/activate`, { method: 'PATCH' });
    setNotice({ kind: 'info', text: `Active matching rule switched to "${versionName}".` });
    await loadTabData('matching');
  }

  async function deleteMatchingRule(id: number, versionName: string) {
    setNotice(null);
    await apiFetch(`/admin/matching-rules/${id}`, { method: 'DELETE' });
    setNotice({ kind: 'info', text: `Deleted archived matching rule "${versionName}".` });
    await loadTabData('matching');
  }

  async function createTaxonomyEntry(type: TaxSubTab, payload: { name: string; label?: string; status: string }) {
    await apiFetch(`/admin/taxonomies/${type}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setNotice({ kind: 'info', text: `Added "${payload.name.trim()}" to ${type}.` });
    loadTabData('taxonomies');
  }

  async function updateTaxonomyEntry(
    type: TaxSubTab,
    id: number,
    payload: { name: string; label?: string; status: string },
  ) {
    await apiFetch(`/admin/taxonomies/${type}/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    setNotice({ kind: 'info', text: `Updated "${payload.name.trim()}" in ${type}.` });
    loadTabData('taxonomies');
  }

  async function updateTaxonomyEntryStatus(
    type: TaxSubTab,
    id: number,
    status: 'active' | 'suspended' | 'inactive',
  ) {
    await apiFetch(`/admin/taxonomies/${type}/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    setNotice({ kind: 'info', text: `${type} entry #${id} status updated to "${status}".` });
    loadTabData('taxonomies');
  }

  async function deleteTaxonomyEntry(type: TaxSubTab, id: number) {
    await apiFetch(`/admin/taxonomies/${type}/${id}`, { method: 'DELETE' });
    setNotice({ kind: 'info', text: `Deleted ${type} entry #${id}.` });
    loadTabData('taxonomies');
  }

  async function createAdminReel(payload: AdminReelPayload) {
    await apiFetch('/admin/reels', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setNotice({ kind: 'info', text: `Published reel "${payload.title}" to website feed.` });
    await loadTabData('reels');
  }

  async function updateAdminReel(id: number, payload: AdminReelPayload) {
    await apiFetch(`/admin/reels/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    setNotice({ kind: 'info', text: `Updated reel #${id}.` });
    await loadTabData('reels');
  }

  async function toggleAdminReelStatus(id: number, nextStatus: 'active' | 'inactive') {
    await apiFetch(`/admin/reels/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    setNotice({ kind: 'info', text: `Reel #${id} status updated to "${nextStatus}".` });
    await loadTabData('reels');
  }

  async function deleteAdminReel(id: number) {
    await apiFetch(`/admin/reels/${id}`, { method: 'DELETE' });
    setNotice({ kind: 'info', text: `Deleted reel #${id}.` });
    await loadTabData('reels');
  }

  if (authChecking) {
    return (
      <div className="login-panel" style={{ minHeight: '100vh' }}>
        <div className="login-card" style={{ textAlign: 'center' }}>Loading SABKA Admin Console...</div>
      </div>
    );
  }

  if (!user) {
    return <LoginView onLogin={handleLogin} error={loginError} />;
  }

  const unresolvedTotal = (kpis?.unresolvedJobReports ?? 0) + (kpis?.unresolvedCandidateReports ?? 0);
  const pendingTotal = (kpis?.pendingEmployerVerifications ?? 0) + (kpis?.pendingJobModerations ?? 0);
  const verificationRatio =
    kpis?.activeEmployers
      ? Math.min(100, Math.round((kpis.activeEmployers / (kpis.activeEmployers + (kpis.pendingEmployerVerifications || 0))) * 100))
      : 96;

  const readNotifSet = new Set(readNotifIds);
  const unreadNotifs = notifications.filter((n) => !readNotifSet.has(n.id));
  const unreadNotifCount = unreadNotifs.length;
  const bellDropdownItems = [...unreadNotifs, ...notifications.filter((n) => readNotifSet.has(n.id))].slice(0, 8);

  const isSuperAdmin = isSuperAdminUser(user);

  const navGroups: {
    heading: string;
    items: {
      key: TabKey;
      label: string;
      icon: any;
      badge?: number;
      subItems?: { key: string; label: string }[];
    }[];
  }[] = [
    {
      heading: 'Workspace',
      items: [
        { key: 'overview', label: 'Dashboard', icon: LayoutDashboard },
        { key: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotifCount },
      ],
    },
    {
      heading: 'Verification & Moderation',
      items: [
        { key: 'employers', label: 'Employers', icon: Building2, badge: kpis?.pendingEmployerVerifications },
        { key: 'jobs', label: 'Jobs', icon: Briefcase, badge: kpis?.pendingJobModerations },
        { key: 'candidates', label: 'Candidates', icon: Users },
        {
          key: 'reports',
          label: 'Reports',
          icon: FileWarning,
          badge: unresolvedTotal,
          subItems: [
            { key: 'jobs', label: 'Reported Jobs' },
            { key: 'candidates', label: 'Reported Candidates' },
          ],
        },
        {
          key: 'grievances',
          label: 'Complaints & Grievances',
          icon: MessageSquareWarning,
          badge: notifications.filter((n) => n.category === 'support').length || undefined,
        },
      ],
    },
    {
      heading: 'AI & Governance',
      items: [
        { key: 'matching', label: 'AI Matching', icon: Sliders },
        { key: 'reels', label: 'Website Reels', icon: Film },
        {
          key: 'taxonomies',
          label: 'Platform Taxonomies',
          icon: Tags,
          subItems: [
            { key: 'categories', label: 'Categories' },
            { key: 'skills', label: 'Skills Loaded' },
            { key: 'industries', label: 'Industries' },
            { key: 'job_roles', label: 'Job Roles Loaded' },
          ],
        },
        ...(isSuperAdmin
          ? [
              {
                key: 'staff' as TabKey,
                label: 'Staff & Roles',
                icon: Shield,
                subItems: [
                  { key: 'staff', label: 'Staff Directory' },
                  { key: 'role', label: 'Roles' },
                ],
              },
            ]
          : [
              {
                key: 'roles' as TabKey,
                label: 'Roles',
                icon: Shield,
              },
            ]),
      ],
    },
    {
      heading: 'Commercial & Audit',
      items: [
        { key: 'billing', label: 'Billing', icon: CreditCard },
        { key: 'audits', label: 'Audit Logs', icon: Activity },
      ],
    },
    {
      heading: 'System',
      items: [
        { key: 'settings', label: 'Settings', icon: Settings },
        { key: 'profile', label: 'Profile', icon: User },
      ],
    },
  ];

  const effectiveParentKey: TabKey = isSuperAdmin && tab === 'roles' ? 'staff' : tab;
  const activeGroup = navGroups.find((g) => g.items.some((i) => i.key === effectiveParentKey));
  const activeItem = activeGroup?.items.find((i) => i.key === effectiveParentKey);
  const activeSubKey =
    tab === 'reports'
      ? reportSubTab
      : tab === 'taxonomies'
        ? taxSubTab
        : tab === 'staff'
          ? 'staff'
          : tab === 'roles'
            ? 'role'
            : 'all';
  const activeSubLabel =
    detailId !== null
      ? `Inspect #${detailId}`
      : activeSubKey !== 'all'
        ? activeItem?.subItems?.find((s) => s.key === activeSubKey)?.label
        : undefined;

  const trimmedMenuQ = menuSearch.trim().toLowerCase();
  const filteredNavGroups = trimmedMenuQ
    ? navGroups
        .map((group) => {
          const matchedItems = group.items
            .map((item) => {
              const parentMatch = item.label.toLowerCase().includes(trimmedMenuQ);
              const matchedSubs = item.subItems?.filter((s) => s.label.toLowerCase().includes(trimmedMenuQ));
              if (parentMatch) return item;
              if (matchedSubs && matchedSubs.length > 0) {
                return { ...item, subItems: matchedSubs };
              }
              return null;
            })
            .filter(Boolean) as typeof group.items;
          return { ...group, items: matchedItems };
        })
        .filter((group) => group.items.length > 0)
    : navGroups;

  function toggleDropdown(key: string) {
    clearFlyoutTimer();
    setHoverFlyout(null);
    setOpenMenuKey((prev) => (prev === key ? null : key));
  }

  function handleNavItemEnter(
    item: { key: TabKey; label: string; badge?: number; subItems?: { key: string; label: string }[] },
    el: HTMLElement,
  ) {
    if (window.innerWidth <= 960 || !sidebarCollapsed) {
      setHoverFlyout(null);
      return;
    }
    clearFlyoutTimer();

    const rect = el.getBoundingClientRect();
    const estimatedHeight = item.subItems ? 56 + item.subItems.length * 36 : 44;
    const clampedTop = Math.max(12, Math.min(rect.top, window.innerHeight - estimatedHeight - 12));
    setHoverFlyout({
      key: item.key,
      label: item.label,
      badge: item.badge,
      subItems: item.subItems,
      top: clampedTop,
      left: rect.right + 10,
    });
  }

  function handleMenuClick(item: { key: TabKey; subItems?: { key: string; label: string }[] }) {
    clearFlyoutTimer();
    setHoverFlyout(null);

    const willToggleClosed = Boolean(item.subItems && !sidebarCollapsed && openMenuKey === item.key && tab === item.key);
    if (willToggleClosed) {
      setOpenMenuKey(null);
    }
    switchTab(item.key, 'all', '', willToggleClosed);
  }

  function handleSubMenuClick(parentKey: TabKey, subKey: string) {
    clearFlyoutTimer();
    setHoverFlyout(null);
    setMobileMenuOpen(false);
    setOpenMenuKey(parentKey);
    navigate(buildSubRoute(parentKey, subKey));
  }

  const initials = (user.name || 'SA')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <aside className={`sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <div className="brand-logo-box">
              <img src="/logo/logo.jpg" alt="SABKA Logo" className="brand-logo-img" />
            </div>
            {!sidebarCollapsed && (
              <div>
                <div className="brand-title">SABKA</div>
                <div className="brand-sub">Job &amp; More</div>
              </div>
            )}
          </div>
          <button className="mobile-menu-btn" onClick={() => setMobileMenuOpen(false)} aria-label="Close sidebar">
            <X size={16} />
          </button>
        </div>

        {!sidebarCollapsed && (
          <div className="sidebar-search-wrap">
            <div className="sidebar-search">
              <Search size={14} color="var(--muted)" />
              <input
                placeholder="Search menu..."
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                aria-label="Search sidebar menu"
              />
              {menuSearch && (
                <button
                  type="button"
                  className="sidebar-search-clear"
                  onClick={() => setMenuSearch('')}
                  aria-label="Clear menu search"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        )}

        <nav
          className="sidebar-nav-scroll"
          aria-label="Sidebar navigation"
          onScroll={() => setHoverFlyout(null)}
        >
          {filteredNavGroups.length === 0 ? (
            <div style={{ padding: '18px 12px', fontSize: 12.5, color: 'var(--muted)', textAlign: 'center' }}>
              No menu found for &ldquo;{menuSearch}&rdquo;
            </div>
          ) : (
            filteredNavGroups.map((group) => (
              <div key={group.heading}>
                <div className="nav-section-label">{group.heading}</div>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isOpen = trimmedMenuQ ? true : openMenuKey === item.key;
                  const isNavActive = effectiveParentKey === item.key;
                  return (
                    <div key={item.key}>
                      <button
                        className={`nav-btn ${isNavActive ? 'active' : ''}`}
                        onClick={() => handleMenuClick(item)}
                        onMouseEnter={(e) => handleNavItemEnter(item, e.currentTarget)}
                        onMouseLeave={scheduleFlyoutClose}
                      >
                        <span className="nav-btn-left">
                          <span className="nav-icon-wrap">
                            <Icon size={16} />
                          </span>
                          {!sidebarCollapsed && <span>{item.label}</span>}
                        </span>
                        {!sidebarCollapsed && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            {item.badge ? <span className="nav-count">{item.badge}</span> : null}
                            {item.subItems ? (
                              <span
                                role="button"
                                tabIndex={0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleDropdown(item.key);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.stopPropagation();
                                    toggleDropdown(item.key);
                                  }
                                }}
                                aria-label={`Toggle ${item.label} submenu`}
                                style={{ display: 'inline-flex', padding: 2 }}
                              >
                                <ChevronDown
                                  size={14}
                                  style={{
                                    transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                                    transition: 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)',
                                    opacity: 0.85,
                                  }}
                                />
                              </span>
                            ) : null}
                          </span>
                        )}
                        {sidebarCollapsed && item.badge ? <span className="nav-dot" /> : null}
                      </button>

                      {!sidebarCollapsed && item.subItems && (
                        <div className={`nav-submenu-wrap ${isOpen ? 'open' : ''}`} aria-hidden={!isOpen}>
                          <div className="nav-submenu-inner">
                            <div className="nav-submenu">
                              {item.subItems.map((sub) => {
                                const isSubActive = effectiveParentKey === item.key && activeSubKey === sub.key;
                                return (
                                  <button
                                    key={sub.key}
                                    className={`nav-sub-btn ${isSubActive ? 'active' : ''}`}
                                    onClick={() => handleSubMenuClick(item.key, sub.key)}
                                    tabIndex={isOpen ? 0 : -1}
                                  >
                                    <span>{sub.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </nav>
      </aside>

      {hoverFlyout && (
        <div
          className="nav-flyout"
          style={{ top: hoverFlyout.top, left: hoverFlyout.left }}
          onMouseEnter={clearFlyoutTimer}
          onMouseLeave={scheduleFlyoutClose}
          role="menu"
          aria-label={`${hoverFlyout.label} submenu`}
        >
          <button
            className={`nav-flyout-head ${tab === hoverFlyout.key && activeSubKey === 'all' ? 'active' : ''}`}
            onClick={() => {
              const target = navGroups.flatMap((g) => g.items).find((i) => i.key === hoverFlyout.key);
              if (target) handleMenuClick(target);
            }}
          >
            <span>{hoverFlyout.label}</span>
            {hoverFlyout.badge ? <span className="nav-count">{hoverFlyout.badge}</span> : null}
          </button>
          {hoverFlyout.subItems && hoverFlyout.subItems.length > 0 && (
            <div className="nav-flyout-list">
              {hoverFlyout.subItems.map((sub) => {
                const isSubActive = tab === hoverFlyout.key && activeSubKey === sub.key;
                return (
                  <button
                    key={sub.key}
                    className={`nav-flyout-item ${isSubActive ? 'active' : ''}`}
                    onClick={() => handleSubMenuClick(hoverFlyout.key, sub.key)}
                  >
                    <span>{sub.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="content-wrap">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu-btn" onClick={() => setMobileMenuOpen(true)} aria-label="Open menu">
              <Menu size={18} />
            </button>
            <button
              className="sidebar-collapse-btn"
              onClick={() => setSidebarCollapsed((c) => !c)}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </button>

            <nav className="breadcrumb" aria-label="Breadcrumb">
              <button className="breadcrumb-link" onClick={() => switchTab('overview')}>
                Admin
              </button>
              <ChevronRight size={13} />
              <span>{activeGroup?.heading}</span>
              <ChevronRight size={13} />
              <span className={activeSubLabel ? 'breadcrumb-link' : 'breadcrumb-current'} onClick={activeSubLabel ? () => handleMenuClick(activeItem!) : undefined}>
                {activeItem?.label}
              </span>
              {activeSubLabel && (
                <>
                  <ChevronRight size={13} />
                  <span className="breadcrumb-current">{activeSubLabel}</span>
                </>
              )}
            </nav>
          </div>

          <div className="topbar-right">
            <span className="health-pill" title="MySQL sabkaworld_db status">
              <span className={`dot ${health?.database?.connected ? 'dot-ok' : 'dot-err'}`} />
              MySQL {health?.database?.connected ? `${health.database.tableCount}` : 'Off'}
            </span>
            <span className="health-pill" title="Python FastAPI AI Engine status">
              <span className={`dot ${health?.aiService?.connected ? 'dot-ok' : 'dot-err'}`} />
              AI {health?.aiService?.connected ? 'On' : 'Off'}
            </span>
            <button
              className="btn btn-outline btn-sm"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              title="Toggle Dark / Light Mode"
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              {theme === 'dark' ? 'Light' : 'Dark'}
            </button>
            <button
              className="btn btn-outline btn-sm"
              onClick={() => {
                if (detailId !== null) {
                  setDetailRefreshKey((k) => k + 1);
                  apiFetch<HealthStatus>('/health').then(setHealth).catch(() => {});
                } else {
                  loadTabData(tab, currentPage, appliedSearch);
                }
              }}
              disabled={busy}
            >
              <RefreshCw size={14} /> {busy ? 'Syncing...' : 'Refresh'}
            </button>

            <div className="notif-menu-wrap" ref={notifMenuRef}>
              <button
                className="topbar-bell-btn"
                onClick={() => {
                  const nextOpen = !notifMenuOpen;
                  setNotifMenuOpen(nextOpen);
                  setUserMenuOpen(false);
                  if (nextOpen) fetchNotifications();
                }}
                aria-label="Notifications"
                aria-expanded={notifMenuOpen}
                title="Notifications"
              >
                <Bell size={16} />
                {unreadNotifCount > 0 && (
                  <span className="topbar-bell-badge">{unreadNotifCount > 99 ? '99+' : unreadNotifCount}</span>
                )}
              </button>

              {notifMenuOpen && (
                <div className="notification-dropdown" role="menu">
                  <div className="notification-dropdown-head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong style={{ fontSize: 13.5 }}>Notifications</strong>
                      <span className={`badge ${unreadNotifCount > 0 ? 'badge-pending' : 'badge-neutral'}`}>
                        {unreadNotifCount > 0 ? `${unreadNotifCount} new` : 'All caught up'}
                      </span>
                    </div>
                    {unreadNotifCount > 0 && (
                      <button
                        type="button"
                        className="notif-mark-btn"
                        onClick={markAllNotifsRead}
                      >
                        <CheckCheck size={13} /> Mark all read
                      </button>
                    )}
                  </div>

                  <div className="notification-dropdown-list">
                    {bellDropdownItems.length === 0 ? (
                      <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--muted)', fontSize: 12.5 }}>
                        No new notifications right now.
                      </div>
                    ) : (
                      bellDropdownItems.map((n) => {
                        const Icon = notifCategoryIcon(n.category);
                        const isUnread = !readNotifSet.has(n.id);
                        return (
                          <button
                            key={n.id}
                            type="button"
                            className={`notification-dropdown-item ${isUnread ? 'unread' : ''}`}
                            onClick={() => openNotificationTarget(n)}
                          >
                            <div className={`notif-icon-badge sm ${n.severity}`}>
                              <Icon size={14} />
                            </div>
                            <div className="notification-item-body">
                              <div className="notification-item-top">
                                <span className="notification-item-title">{n.title}</span>
                                {isUnread && <span className="notif-new-dot" title="New" />}
                              </div>
                              <div className="notification-item-desc">{n.description}</div>
                              <div className="notification-item-time">{formatNotifTime(n.createdAt)}</div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>

                  <div className="notification-dropdown-foot">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ width: '100%', justifyContent: 'center' }}
                      onClick={() => {
                        setNotifMenuOpen(false);
                        switchTab('notifications');
                      }}
                    >
                      View all notifications ({notifications.length})
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="user-menu-wrap" ref={userMenuRef}>
              <button
                className="topbar-user-btn"
                onClick={() => setUserMenuOpen((o) => !o)}
                aria-expanded={userMenuOpen}
              >
                <span className="topbar-avatar">{initials}</span>
                <span>{user.name}</span>
                <ChevronDown size={14} color="var(--muted)" />
              </button>

              {userMenuOpen && (
                <div className="user-dropdown" role="menu">
                  <div className="user-dropdown-head">
                    <div style={{ fontSize: 13, fontWeight: 700 }}>{user.name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{user.email || user.mobile}</div>
                    <span className="badge badge-indigo" style={{ marginTop: 6 }}>
                      <ShieldCheck size={11} /> {user.roleName}
                    </span>
                  </div>

                  <button
                    className="user-dropdown-item"
                    onClick={() => {
                      setUserMenuOpen(false);
                      switchTab('profile');
                    }}
                  >
                    <span className="user-dropdown-item-left"><User size={15} /> Profile</span>
                  </button>

                  <button
                    className="user-dropdown-item"
                    onClick={() => {
                      setUserMenuOpen(false);
                      switchTab('settings');
                    }}
                  >
                    <span className="user-dropdown-item-left"><Settings size={15} /> Settings</span>
                  </button>

                  <button
                    className="user-dropdown-item"
                    onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                  >
                    <span className="user-dropdown-item-left">
                      {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
                      {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                    </span>
                    <span className="badge badge-neutral">{theme === 'dark' ? 'Dark' : 'Light'}</span>
                  </button>

                  <div className="user-dropdown-sep" />

                  <button
                    className="user-dropdown-item danger"
                    onClick={() => {
                      setUserMenuOpen(false);
                      logout();
                    }}
                  >
                    <span className="user-dropdown-item-left"><LogOut size={15} /> Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="main-body">
          {notice && (
            <div className={`alert-banner ${notice.kind === 'error' ? 'alert-error' : 'alert-info'}`}>
              <span>{notice.text}</span>
              <button className="btn btn-outline btn-sm" onClick={() => setNotice(null)}>
                Dismiss
              </button>
            </div>
          )}

          {(() => {
            const loadingFallback = (label: string) => (
              <div className="card" style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>
                Loading {label}...
              </div>
            );

            const overviewElement = !kpis ? (
              loadingFallback('dashboard metrics')
            ) : (
              <>
                <section className="hero-banner">
                  <div>
                    <div className="hero-greeting">Hello, {user.name}!</div>
                    <h1 className="hero-headline">
                      {pendingTotal.toLocaleString()} reviews waiting across your ecosystem
                    </h1>
                    <button
                      className="btn btn-primary"
                      style={{ padding: '11px 18px' }}
                      onClick={() => switchTab('employers', 'pending_review')}
                    >
                      Review Pending Queue <ArrowUpRight size={16} />
                    </button>
                  </div>

                  <div className="hero-tiles">
                    <button className="hero-tile tile-plum" onClick={() => switchTab('candidates', 'active')}>
                      <span className="hero-tile-num">01</span>
                      <Users size={72} className="tile-deco" />
                      <div>
                        <div className="hero-tile-val">{kpis.activeCandidates.toLocaleString()}</div>
                        <div className="hero-tile-label">Active Candidates</div>
                      </div>
                    </button>

                    <button className="hero-tile tile-teal" onClick={() => switchTab('employers', 'active')}>
                      <span className="hero-tile-num">02</span>
                      <Building2 size={72} className="tile-deco" />
                      <div>
                        <div className="hero-tile-val">{kpis.activeEmployers.toLocaleString()}</div>
                        <div className="hero-tile-label">Verified Employers</div>
                      </div>
                    </button>

                    <button className="hero-tile tile-deep" onClick={() => switchTab('jobs', 'active')}>
                      <span className="hero-tile-num">03</span>
                      <Briefcase size={72} className="tile-deco" />
                      <div>
                        <div className="hero-tile-val">{kpis.activeJobs.toLocaleString()}</div>
                        <div className="hero-tile-label">Active Openings</div>
                      </div>
                    </button>
                  </div>
                </section>

                <section className="dashboard-split">
                  <div className="card">
                    <div className="pipeline-head">
                      <div>
                        <div style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 600 }}>Operations Pipeline</div>
                        <h2 style={{ margin: '2px 0 0', fontSize: 20 }}>Recruitment &amp; Governance</h2>
                      </div>
                      <div className="progress-inline">
                        <div className="progress-track">
                          <div className="progress-fill" style={{ width: `${verificationRatio}%` }} />
                        </div>
                        <strong style={{ fontSize: 13 }}>{verificationRatio}%</strong>
                      </div>
                    </div>

                    <div className="stepper-list">
                      <div className="stepper-row" onClick={() => switchTab('employers', 'pending_review')}>
                        <div className="stepper-icon"><Building2 size={17} /><span className="stepper-check">✓</span></div>
                        <strong>Employer Verification</strong>
                        <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                          {kpis.pendingEmployerVerifications} companies awaiting document review
                        </span>
                        <span className="badge badge-pending">Review</span>
                      </div>

                      <div className="stepper-row" onClick={() => switchTab('jobs', 'pending_review')}>
                        <div className="stepper-icon"><Briefcase size={17} /><span className="stepper-check">✓</span></div>
                        <strong>Job Moderation</strong>
                        <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                          {kpis.pendingJobModerations} vacancies pending approval
                        </span>
                        <span className="badge badge-pending">Queue</span>
                      </div>

                      <div className="stepper-row" onClick={() => switchTab('candidates', 'active')}>
                        <div className="stepper-icon"><Users size={17} /><span className="stepper-check">✓</span></div>
                        <strong>Applications &amp; Hires</strong>
                        <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                          {kpis.totalApplications.toLocaleString()} applications · {kpis.totalPlacements.toLocaleString()} placements
                        </span>
                        <span className="badge badge-active">Live</span>
                      </div>

                      <div className="stepper-row" onClick={() => switchTab('billing')}>
                        <div className="stepper-icon"><CreditCard size={17} /></div>
                        <strong>Commercial Revenue</strong>
                        <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                          ₹ {Number(kpis.totalSubscriptionRevenue).toLocaleString()} total subscription payments
                        </span>
                        <span className="badge badge-indigo">Ledger</span>
                      </div>
                    </div>

                    <div style={{ marginTop: 20, paddingTop: 18, borderTop: '1px solid var(--border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                        <div>
                          <strong style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <Sparkles size={15} color="#30829b" /> Quick AI Match Tester
                          </strong>
                          <div style={{ fontSize: 12, color: 'var(--muted)' }}>Score top candidates for any Job ID</div>
                        </div>
                        <form onSubmit={runMatchPreview} className="toolbar-group">
                          <input
                            className="input"
                            style={{ width: 120 }}
                            value={matchJobId}
                            onChange={(e) => setMatchJobId(e.target.value)}
                            placeholder="Job ID"
                          />
                          <button className="btn btn-primary btn-sm" type="submit" disabled={matchLoading}>
                            {matchLoading ? 'Scoring...' : 'Run Match'}
                          </button>
                        </form>
                      </div>

                      {matchPreview && (
                        <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
                          <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                            {matchPreview.jobRole} · <code>{matchPreview.ruleVersion}</code>
                          </div>
                          {(matchPreview.matches || []).map((m: any) => (
                            <div key={m.candidateId} className="detail-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <div>
                                <strong>{m.name}</strong>
                                <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{m.strengths?.[0] || m.gaps?.[0] || '6-factor scored'}</div>
                              </div>
                              <span className="badge badge-active">{m.totalScore}% ({m.band})</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="card">
                    <div className="pipeline-head" style={{ marginBottom: 8 }}>
                      <h2 style={{ margin: 0, fontSize: 19 }}>Action Queue</h2>
                      <button className="btn btn-outline btn-sm" onClick={() => switchTab('reports')}>
                        See all
                      </button>
                    </div>

                    <div className="queue-group-title">Requires Attention</div>
                    <div className="queue-item" onClick={() => switchTab('employers', 'pending_review')}>
                      <div>
                        <strong>Employer KYC Approvals</strong>
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>{kpis.pendingEmployerVerifications} pending businesses</div>
                      </div>
                      <span className="tag-chip"><span className="dot" style={{ background: '#30829b' }} /> Verify</span>
                    </div>

                    <div className="queue-item" onClick={() => switchTab('jobs', 'pending_review')}>
                      <div>
                        <strong>Pending Job Listings</strong>
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>{kpis.pendingJobModerations} jobs awaiting review</div>
                      </div>
                      <span className="tag-chip"><span className="dot" style={{ background: '#632e75' }} /> Moderate</span>
                    </div>

                    <div className="queue-group-title">Safety &amp; Governance</div>
                    <div className="queue-item" onClick={() => switchTab('reports')}>
                      <div>
                        <strong>Unresolved Reports</strong>
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                          {kpis.unresolvedJobReports} job · {kpis.unresolvedCandidateReports} candidate reports
                        </div>
                      </div>
                      <span className="tag-chip"><span className="dot" style={{ background: '#ef4444' }} /> Disputes</span>
                    </div>

                    <div className="queue-item" onClick={() => navigate('/taxonomies/categories')}>
                      <div>
                        <strong>Job Categories</strong>
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                          {Number(kpis.totalCategories ?? 0).toLocaleString()} active categories
                        </div>
                      </div>
                      <span className="tag-chip"><span className="dot" style={{ background: '#c084fc' }} /> Categories</span>
                    </div>

                    <div className="queue-item" onClick={() => switchTab('audits')}>
                      <div>
                        <strong>Active Platform Users</strong>
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>{kpis.activeUsers.toLocaleString()} total active accounts</div>
                      </div>
                      <span className="tag-chip"><span className="dot" style={{ background: '#14b8a6' }} /> Audit</span>
                    </div>
                  </div>
                </section>
              </>
            );

            const renderDirectory = (mode: 'employers' | 'jobs' | 'candidates') => {
              const state = mode === 'employers' ? employersState : mode === 'jobs' ? jobsState : candidatesState;
              const entityType = mode === 'employers' ? 'employer' : mode === 'jobs' ? 'job' : 'candidate';
              return (
                <DirectoryPage
                  mode={mode}
                  items={state.items}
                  total={state.total}
                  page={state.page}
                  limit={currentLimit}
                  statusFilter={statusFilter}
                  searchQ={searchQ}
                  onSearchQChange={setSearchQ}
                  onStatusChange={(next) => updateDirectoryQuery({ status: next, page: 1 })}
                  onSearchSubmit={() => updateDirectoryQuery({ q: searchQ, page: 1 })}
                  onClearSearch={() => {
                    setSearchQ('');
                    updateDirectoryQuery({ q: '', page: 1 });
                  }}
                  onResetFilters={() => {
                    setSearchQ('');
                    switchTab(mode);
                  }}
                  onPageChange={(p) => updateDirectoryQuery({ page: p })}
                  onLimitChange={(l) => updateDirectoryQuery({ limit: l, page: 1 })}
                  onInspect={(item) => navigate(`/${mode}/${item.id}`)}
                  onUpdateStatus={(id, status, reason) => updateEntityStatus(entityType, id, status, reason)}
                  statusBadgeClass={statusBadgeClass}
                />
              );
            };

            const renderReports = (mode: ReportSubTab) =>
              !reports ? (
                loadingFallback('reports queue')
              ) : (
                <ReportsPage mode={mode} reports={reports} onResolve={resolveReport} />
              );

            const matchingElement = !matchingRules ? (
              loadingFallback('matching rules')
            ) : (
              <MatchingPage
                matchingRules={matchingRules}
                ruleForm={ruleForm}
                onChangeForm={setRuleForm}
                onSaveRule={saveMatchingRule}
                onActivateRule={activateMatchingRule}
                onDeleteRule={deleteMatchingRule}
              />
            );

            const renderTaxonomies = (mode: TaxSubTab) =>
              !taxonomies ? (
                loadingFallback('taxonomies')
              ) : (
                <TaxonomiesPage
                  mode={mode}
                  taxonomies={taxonomies}
                  onCreateEntry={createTaxonomyEntry}
                  onUpdateEntry={updateTaxonomyEntry}
                  onToggleEntryStatus={updateTaxonomyEntryStatus}
                  onDeleteEntry={deleteTaxonomyEntry}
                />
              );

            const staffElement = !staff ? (
              loadingFallback('staff directory')
            ) : (
              <StaffPage
                staff={staff}
                currentUserId={user.sub}
                onCreateStaff={createStaffMember}
                onUpdateStaff={updateStaffMember}
                onToggleStaffStatus={updateStaffMemberStatus}
                onDeleteStaff={deleteStaffMember}
              />
            );

            const rolesElement = !staff ? (
              loadingFallback('roles & permissions')
            ) : (
              <RolesPage
                staff={staff}
                onCreateRole={createStaffRole}
                onUpdateRole={updateStaffRole}
                onToggleRoleStatus={updateStaffRoleStatus}
                onDeleteRole={deleteStaffRole}
              />
            );

            const billingElement = !billing ? (
              loadingFallback('billing & plans')
            ) : (
              <BillingPage billing={billing} totalRevenue={kpis?.totalSubscriptionRevenue || 0} />
            );

            const reelsElement = !reelsItems ? (
              loadingFallback('website reels')
            ) : (
              <ReelsPage
                reels={reelsItems}
                onCreateReel={createAdminReel}
                onUpdateReel={updateAdminReel}
                onToggleReelStatus={toggleAdminReelStatus}
                onDeleteReel={deleteAdminReel}
              />
            );

            const auditsElement = <AuditsPage audits={audits} />;

            const notificationsElement = (
              <NotificationsPage
                items={notifications}
                readIds={readNotifIds}
                busy={busy}
                onMarkRead={markNotifRead}
                onMarkAllRead={markAllNotifsRead}
                onOpenRoute={openNotificationTarget}
                onRefresh={() => loadTabData('notifications', 1)}
              />
            );

            const settingsElement = (
              <SettingsPage
                theme={theme}
                onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                sidebarCollapsed={sidebarCollapsed}
                onToggleSidebar={() => setSidebarCollapsed((c) => !c)}
                health={health}
                busy={busy}
                onRefreshHealth={() => loadTabData('settings', 1)}
                onNavigate={(next) => switchTab(next)}
              />
            );

            const profileElement = (
              <ProfilePage
                user={user}
                initials={initials}
                onNavigate={(next) => switchTab(next)}
                onLogout={logout}
              />
            );

            return (
              <Routes>
                <Route path="/" element={<Navigate to="/overview" replace />} />
                <Route path="/login" element={<Navigate to="/overview" replace />} />
                <Route path="/overview" element={overviewElement} />
                <Route path="/notifications" element={notificationsElement} />
                <Route path="/employers" element={renderDirectory('employers')} />
                <Route
                  path="/employers/:id"
                  element={
                    <EntityDetailPage
                      type="employer"
                      refreshKey={detailRefreshKey}
                      onUpdateStatus={updateEntityStatus}
                    />
                  }
                />
                <Route path="/jobs" element={renderDirectory('jobs')} />
                <Route
                  path="/jobs/:id"
                  element={
                    <EntityDetailPage
                      type="job"
                      refreshKey={detailRefreshKey}
                      onUpdateStatus={updateEntityStatus}
                    />
                  }
                />
                <Route path="/candidates" element={renderDirectory('candidates')} />
                <Route
                  path="/candidates/:id"
                  element={
                    <EntityDetailPage
                      type="candidate"
                      refreshKey={detailRefreshKey}
                      onUpdateStatus={updateEntityStatus}
                    />
                  }
                />
                <Route path="/reports" element={<Navigate to="/reports/jobs" replace />} />
                <Route path="/reports/jobs" element={renderReports('jobs')} />
                <Route path="/reports/candidates" element={renderReports('candidates')} />
                <Route path="/reports/grievances" element={<Navigate to="/grievances" replace />} />
                <Route path="/grievances" element={renderReports('grievances')} />
                <Route path="/matching" element={matchingElement} />
                <Route path="/reels" element={reelsElement} />
                <Route path="/taxonomies" element={<Navigate to="/taxonomies/categories" replace />} />
                <Route path="/categories" element={<Navigate to="/taxonomies/categories" replace />} />
                <Route path="/taxonomies/categories" element={renderTaxonomies('categories')} />
                <Route path="/taxonomies/skills" element={renderTaxonomies('skills')} />
                <Route path="/taxonomies/industries" element={renderTaxonomies('industries')} />
                <Route path="/taxonomies/job-roles" element={renderTaxonomies('job_roles')} />
                <Route path="/taxonomies/job_roles" element={<Navigate to="/taxonomies/job-roles" replace />} />
                <Route path="/staff" element={isSuperAdmin ? staffElement : <Navigate to="/overview" replace />} />
                <Route path="/roles" element={rolesElement} />
                <Route path="/staff/users" element={<Navigate to={isSuperAdmin ? '/staff' : '/overview'} replace />} />
                <Route path="/staff/roles" element={<Navigate to="/roles" replace />} />
                <Route path="/staff/staff" element={<Navigate to={isSuperAdmin ? '/staff' : '/overview'} replace />} />
                <Route path="/staff/role" element={<Navigate to="/roles" replace />} />
                <Route path="/billing" element={billingElement} />
                <Route path="/audits" element={auditsElement} />
                <Route path="/settings" element={settingsElement} />
                <Route path="/profile" element={profileElement} />
                <Route path="*" element={<Navigate to="/overview" replace />} />
              </Routes>
            );
          })()}
        </main>
      </div>
    </div>
  );
}
