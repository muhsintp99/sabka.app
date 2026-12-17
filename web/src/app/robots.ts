import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

const PRIVATE_PATHS = ['/candidate', '/employer', '/notifications', '/my-jobs', '/login'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/jobs',
          '/cv-builder',
          '/about',
          '/contact',
          '/support',
          '/help',
          '/interview-tips',
          '/safety-tips',
          '/download',
          '/sitemap',
        ],
        disallow: PRIVATE_PATHS,
      },
      {
        userAgent: ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'ClaudeBot', 'Google-Extended'],
        allow: ['/', '/jobs', '/about', '/help', '/interview-tips', '/safety-tips', '/support', '/sitemap', '/llms.txt'],
        disallow: PRIVATE_PATHS,
      },
    ],
    sitemap: [
      `${SITE_URL}/sitemap.xml`,
      `${SITE_URL}/sitemap-pages.xml`,
      `${SITE_URL}/sitemap-categories.xml`,
      `${SITE_URL}/sitemap-jobs.xml`,
    ],
    host: SITE_URL,
  };
}
