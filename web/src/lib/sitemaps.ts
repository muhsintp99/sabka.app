import type { MetadataRoute } from 'next';
import { fetchFilters, fetchJobs } from '@/lib/api';
import { absoluteUrl } from '@/lib/seo';

export const STATIC_SITEMAP_PAGES: {
  path: string;
  label: string;
  group: 'core' | 'guides' | 'legal';
  priority: number;
  changeFrequency: 'daily' | 'weekly' | 'monthly';
}[] = [
  { path: '/', label: 'Home — SABKA World', group: 'core', priority: 1.0, changeFrequency: 'daily' },
  { path: '/jobs', label: 'Browse Verified Jobs', group: 'core', priority: 0.95, changeFrequency: 'daily' },
  { path: '/cv-builder', label: '6-Step AI CV Builder & Document Checker', group: 'core', priority: 0.9, changeFrequency: 'weekly' },
  { path: '/about', label: 'About SABKA & EMFORX Solutions', group: 'core', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/download', label: 'Download Android & iOS Apps', group: 'core', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/contact', label: 'Contact Us', group: 'core', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/interview-tips', label: 'Interview Tips & Hiring Guide', group: 'guides', priority: 0.75, changeFrequency: 'monthly' },
  { path: '/safety-tips', label: 'Safety Tips & Fraud Prevention', group: 'guides', priority: 0.75, changeFrequency: 'monthly' },
  { path: '/help', label: 'Help Center', group: 'guides', priority: 0.75, changeFrequency: 'monthly' },
  { path: '/support', label: 'Support & Grievances Desk', group: 'guides', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/sitemap', label: 'HTML Sitemap', group: 'guides', priority: 0.5, changeFrequency: 'weekly' },
  { path: '/terms', label: 'Terms of Use', group: 'legal', priority: 0.4, changeFrequency: 'monthly' },
  { path: '/privacy-policy', label: 'Privacy Policy', group: 'legal', priority: 0.4, changeFrequency: 'monthly' },
  { path: '/refund-policy', label: 'Refund & Cancellation Policy', group: 'legal', priority: 0.4, changeFrequency: 'monthly' },
];

export function getPageSitemapEntries(): MetadataRoute.Sitemap {
  const now = new Date();
  return STATIC_SITEMAP_PAGES.map((page) => ({
    url: absoluteUrl(page.path),
    lastModified: now,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));
}

export async function getCategorySitemapEntries(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  try {
    const filters = await fetchFilters();
    return (filters?.industries || [])
      .filter((ind: any) => ind?.id)
      .map((ind: any) => ({
        url: absoluteUrl(`/jobs?industryId=${ind.id}`),
        lastModified: now,
        changeFrequency: 'daily' as const,
        priority: 0.8,
      }));
  } catch {
    return [];
  }
}

export async function getJobSitemapEntries(limit = 200): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  try {
    const res = await fetchJobs({ limit });
    return (res?.items || [])
      .filter((job: any) => job?.id)
      .map((job: any) => ({
        url: absoluteUrl(`/jobs/${job.id}`),
        lastModified: job.updated_at ? new Date(job.updated_at) : now,
        changeFrequency: 'daily' as const,
        priority: 0.85,
      }));
  } catch {
    return [];
  }
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function renderUrlSetXml(entries: MetadataRoute.Sitemap): string {
  const urls = entries
    .map((item) => {
      const lastmod =
        item.lastModified instanceof Date
          ? item.lastModified.toISOString()
          : item.lastModified
            ? String(item.lastModified)
            : new Date().toISOString();
      return [
        '<url>',
        `<loc>${escapeXml(item.url)}</loc>`,
        `<lastmod>${escapeXml(lastmod)}</lastmod>`,
        item.changeFrequency ? `<changefreq>${item.changeFrequency}</changefreq>` : '',
        typeof item.priority === 'number' ? `<priority>${item.priority}</priority>` : '',
        '</url>',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
