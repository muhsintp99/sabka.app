import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Contact SABKA & EMFORX Solutions',
  description:
    'Reach SABKA World support and EMFORX Solutions Private Limited by phone (+91 81398 92555), email (support@sabkaworld.com), or contact form.',
  path: '/contact',
  keywords: ['SABKA contact', 'Sabka support phone', 'EMFORX Solutions contact'],
});

export default function ContactLayout({ children }: { children: ReactNode }) {
  return children;
}
