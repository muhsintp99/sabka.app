import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Employer Recruitment Hub',
  description: 'Manage your verified company profile, job vacancies, and AI-ranked shortlists on SABKA.',
  path: '/employer',
  noIndex: true,
});

export default function EmployerLayout({ children }: { children: ReactNode }) {
  return children;
}
