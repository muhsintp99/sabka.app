import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Candidate Dashboard',
  description: 'Manage your SABKA candidate profile, saved AI CVs, and job applications.',
  path: '/candidate',
  noIndex: true,
});

export default function CandidateLayout({ children }: { children: ReactNode }) {
  return children;
}
