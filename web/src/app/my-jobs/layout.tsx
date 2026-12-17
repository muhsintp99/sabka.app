import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'My Job Activity — Interviews, Shortlisted, Applied & Saved Jobs',
  description: 'Track interviews, shortlisted status, applied openings, and saved jobs on SABKA.',
  path: '/my-jobs',
  noIndex: true,
});

export default function MyJobsLayout({ children }: { children: ReactNode }) {
  return children;
}
