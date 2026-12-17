import { getPageSitemapEntries, renderUrlSetXml } from '@/lib/sitemaps';

export async function GET() {
  const xml = renderUrlSetXml(getPageSitemapEntries());
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    },
  });
}
