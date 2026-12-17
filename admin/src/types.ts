export type TabKey =
  | 'overview'
  | 'notifications'
  | 'employers'
  | 'jobs'
  | 'candidates'
  | 'reports'
  | 'grievances'
  | 'matching'
  | 'reels'
  | 'taxonomies'
  | 'staff'
  | 'roles'
  | 'billing'
  | 'audits'
  | 'settings'
  | 'profile';

export interface AdminNotification {
  id: string;
  category: 'employer' | 'job' | 'report' | 'support' | 'audit';
  severity: 'warning' | 'danger' | 'info';
  title: string;
  description: string;
  route: string;
  createdAt?: string | null;
}

export interface AdminUser {
  sub: number;
  name: string;
  email: string | null;
  mobile: string | null;
  roleId: number;
  roleName: string;
  roleType: string;
  isAdmin: boolean;
  isSuperAdmin?: boolean;
  permissions?: string[];
}

export interface HealthStatus {
  status: string;
  database?: { connected: boolean; tableCount?: number };
  aiService?: { connected: boolean };
}
