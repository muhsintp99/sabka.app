import { getJobSitemapEntries, renderUrlSetXml } from '@/lib/sitemaps';

export async function GET() {
  const entries = await getJobSitemapEntries(500);
  const xml = renderUrlSetXml(entries);
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=600, s-maxage=600',
    },
  });
}
