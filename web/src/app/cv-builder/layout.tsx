import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: '6-Step AI CV Builder & Document Checker',
  description:
    'Upload a PDF, DOCX, DOC, or TXT resume for instant ATS verification and extraction, or build a fresh ATS resume across 4 professional templates on SABKA.',
  path: '/cv-builder',
  keywords: ['AI CV Builder', 'ATS Resume Checker', 'free resume maker India'],
});

export default function CvBuilderLayout({ children }: { children: ReactNode }) {
  return children;
}
