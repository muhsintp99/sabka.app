import { getCategorySitemapEntries, renderUrlSetXml } from '@/lib/sitemaps';

export async function GET() {
  const entries = await getCategorySitemapEntries();
  const xml = renderUrlSetXml(entries);
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=1800, s-maxage=1800',
    },
  });
}
