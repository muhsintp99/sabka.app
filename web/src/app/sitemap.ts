import type { MetadataRoute } from 'next';
import { getCategorySitemapEntries, getJobSitemapEntries, getPageSitemapEntries } from '@/lib/sitemaps';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categoryEntries, jobEntries] = await Promise.all([
    getCategorySitemapEntries(),
    getJobSitemapEntries(150),
  ]);

  return [
    ...getPageSitemapEntries(),
    ...categoryEntries,
    ...jobEntries,
  ];
}
