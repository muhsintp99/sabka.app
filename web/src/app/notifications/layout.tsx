import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Notifications',
  description: 'View real-time application, interview, and support ticket updates on SABKA.',
  path: '/notifications',
  noIndex: true,
});

export default function NotificationsLayout({ children }: { children: ReactNode }) {
  return children;
}
