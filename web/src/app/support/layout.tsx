import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Support, Complaints & Grievances Desk',
  description:
    'Submit support tickets, employer verification questions, or job grievance complaints directly to the SABKA Operations & Trust team.',
  path: '/support',
  keywords: ['SABKA support', 'grievance desk', 'job complaint'],
});

export default function SupportLayout({ children }: { children: ReactNode }) {
  return children;
}
