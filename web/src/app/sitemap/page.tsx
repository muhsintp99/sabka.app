import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Briefcase, FileCode2, FileText, Globe2, Layers, ShieldCheck } from 'lucide-react';
import { InfoPageShell } from '@/components/InfoPageShell';
import { fetchFilters, fetchJobs } from '@/lib/api';
import { buildPageMetadata } from '@/lib/seo';
import { STATIC_SITEMAP_PAGES } from '@/lib/sitemaps';

export const metadata: Metadata = buildPageMetadata({
  title: 'Website Sitemaps & Directory Index',
  description:
    'Browse all SABKA World HTML pages, job industries, active verified openings, XML sitemaps, and AI crawler feeds.',
  path: '/sitemap',
  keywords: ['SABKA sitemap', 'XML sitemaps', 'job directory index'],
});

export default async function HtmlSitemapPage() {
  const [filters, jobs] = await Promise.all([
    fetchFilters(),
    fetchJobs({ limit: 24 }),
  ]);

  const corePages = STATIC_SITEMAP_PAGES.filter((p) => p.group === 'core');
  const guidePages = STATIC_SITEMAP_PAGES.filter((p) => p.group === 'guides');
  const legalPages = STATIC_SITEMAP_PAGES.filter((p) => p.group === 'legal');
  const industries = filters?.industries || [];
  const jobItems = jobs?.items || [];

  return (
    <InfoPageShell
      badge="Directory & Crawler Index"
      title="SABKA World Sitemaps"
      subtitle="Complete directory of public web pages, verified job categories, active openings, XML sitemaps, and AI/GEO discovery files."
    >
      {/* XML Sitemaps & Crawler Feeds */}
      <article className="card" style={{ display: 'grid', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="stat-icon" style={{ width: 40, height: 40, background: '#4A277C', color: '#ffffff' }}>
            <FileCode2 size={18} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: 19 }}>XML Sitemaps &amp; AI Crawler Feeds (SEO / AEO / GEO)</h2>
            <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--muted)' }}>
              Machine-readable XML feeds and Generative Engine Optimization descriptors
            </p>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
          {[
            { href: '/sitemap.xml', label: 'Master XML Sitemap', sub: 'Pages + Categories + Jobs' },
            { href: '/sitemap-pages.xml', label: 'Pages XML Sitemap', sub: 'Core, Career Guides & Legal' },
            { href: '/sitemap-categories.xml', label: 'Categories XML Sitemap', sub: `${industries.length} Job Industries` },
            { href: '/sitemap-jobs.xml', label: 'Jobs XML Sitemap', sub: 'Active Verified Openings' },
            { href: '/robots.txt', label: 'Robots Policy', sub: 'Google, Bing, GPTBot & Perplexity' },
            { href: '/llms.txt', label: 'AI / GEO llms.txt', sub: 'Verified Brand & Platform Facts' },
          ].map((feed) => (
            <a
              key={feed.href}
              href={feed.href}
              target="_blank"
              rel="noopener noreferrer"
              className="verified-mini-row"
            >
              <div>
                <strong style={{ display: 'block', fontSize: 13.5 }}>{feed.label}</strong>
                <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>{feed.sub}</span>
              </div>
              <ArrowRight size={14} />
            </a>
          ))}
        </div>
      </article>

      {/* Core Pages, Career Guides & Legal */}
      <div className="portal-grid">
        <article className="card" style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Globe2 size={18} color="var(--primary)" />
            <h2 style={{ margin: 0, fontSize: 18 }}>Core Platform Pages</h2>
          </div>
          <div className="verified-mini-list">
            {corePages.map((p) => (
              <Link key={p.path} href={p.path} className="verified-mini-row">
                <span style={{ fontWeight: 600, fontSize: 13.5 }}>{p.label}</span>
                <ArrowRight size={14} />
              </Link>
            ))}
          </div>
        </article>

        <article className="card" style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <ShieldCheck size={18} color="var(--primary)" />
            <h2 style={{ margin: 0, fontSize: 18 }}>Career Guides, Support &amp; Policies</h2>
          </div>
          <div className="verified-mini-list">
            {[...guidePages, ...legalPages].map((p) => (
              <Link key={p.path} href={p.path} className="verified-mini-row">
                <span style={{ fontWeight: 600, fontSize: 13.5 }}>{p.label}</span>
                <ArrowRight size={14} />
              </Link>
            ))}
          </div>
        </article>
      </div>

      {/* Job Industries */}
      {industries.length > 0 && (
        <article className="card" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Layers size={18} color="var(--primary)" />
            <h2 style={{ margin: 0, fontSize: 18 }}>Job Industries &amp; Categories ({industries.length})</h2>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {industries.map((ind: any) => (
              <Link
                key={ind.id}
                href={`/jobs?industryId=${ind.id}`}
                className="badge"
                style={{ padding: '6px 11px', fontSize: 12.5 }}
              >
                {ind.name}
              </Link>
            ))}
          </div>
        </article>
      )}

      {/* Latest Verified Jobs */}
      {jobItems.length > 0 && (
        <article className="card" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <Briefcase size={18} color="var(--primary)" />
              <h2 style={{ margin: 0, fontSize: 18 }}>Recent Verified Job Pages</h2>
            </div>
            <Link href="/jobs" className="btn btn-outline" style={{ padding: '6px 12px', fontSize: 12.5 }}>
              <FileText size={13} /> Browse All Jobs
            </Link>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 8 }}>
            {jobItems.map((job: any) => (
              <Link key={job.id} href={`/jobs/${job.id}`} className="verified-mini-row">
                <div style={{ minWidth: 0 }}>
                  <strong style={{ display: 'block', fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {job.job_role}
                  </strong>
                  <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                    {job.company_name || 'Verified Employer'} · {job.vacancy_location_name || 'India'}
                  </span>
                </div>
                <ArrowRight size={13} />
              </Link>
            ))}
          </div>
        </article>
      )}
    </InfoPageShell>
  );
}
