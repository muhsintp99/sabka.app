import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Award, Briefcase, Building2, CheckCircle2, FileText, Globe2, HeartHandshake, HelpCircle, ShieldCheck, Sparkles } from 'lucide-react';
import { InfoPageShell } from '@/components/InfoPageShell';
import { JsonLd } from '@/components/JsonLd';
import { fetchPublicStats, formatNum } from '@/lib/api';
import { buildPageMetadata, faqJsonLd, SABKA_CORE_FAQS } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'About SABKA & EMFORX Solutions Private Limited',
  description:
    'EMFORX Solutions Private Limited is recognized by Startup India (DPIIT) and registered with the Kerala Startup Mission, operating Sabka mobile app and Sabkaworld.com.',
  path: '/about',
  keywords: ['EMFORX Solutions Private Limited', 'Kerala Startup Mission', 'Startup India DPIIT', 'About Sabka World'],
});

export default async function AboutPage() {
  const stats = await fetchPublicStats();

  return (
    <InfoPageShell
      badge="About Us · Sabka World"
      title="EMFORX Solutions Private Limited & SABKA"
      subtitle="Recognized by Startup India, accredited by DPIIT, and registered with the Kerala Startup Mission — connecting job seekers and employers across India."
    >
      <div className="stats-grid" style={{ marginTop: 0 }}>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#f3e8ff', color: '#632e75' }}><Briefcase size={20} /></div>
          <div>
            <div className="stat-num">{stats?.activeJobs ? formatNum(stats.activeJobs) : '53,800+'}</div>
            <div className="stat-label">Verified Job Openings</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#eef2ff', color: '#4338ca' }}><Building2 size={20} /></div>
          <div>
            <div className="stat-num">{stats?.verifiedEmployers ? formatNum(stats.verifiedEmployers) : '8,200+'}</div>
            <div className="stat-label">KYC-Verified Employers</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#ccfbf1', color: '#0f766e' }}><Award size={20} /></div>
          <div>
            <div className="stat-num">DPIIT &amp; KSUM</div>
            <div className="stat-label">Startup India Accredited</div>
          </div>
        </div>
      </div>

      {/* About Our Company + More About EMFORX */}
      <div className="portal-grid">
        <article className="card" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="stat-icon" style={{ width: 38, height: 38, background: 'var(--primary-soft)', color: 'var(--primary-dark)' }}>
              <ShieldCheck size={18} />
            </div>
            <h2 style={{ margin: 0, fontSize: 21 }}>About Our Company</h2>
          </div>
          <p style={{ margin: 0, color: 'var(--muted)', lineHeight: 1.75 }}>
            EMFORX Solutions Private Limited is a distinguished startup recognized by Startup India and accredited by the
            Department for Promotion of Industry and Internal Trade (DPIIT) of India. We are proudly associated and
            registered with the Kerala Startup Mission.
          </p>
        </article>

        <article className="card" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="stat-icon" style={{ width: 38, height: 38, background: '#4A277C', color: '#ffffff' }}>
              <Building2 size={18} />
            </div>
            <h2 style={{ margin: 0, fontSize: 21 }}>More About EMFORX Solutions Private Limited</h2>
          </div>
          <p style={{ margin: 0, color: 'var(--muted)', lineHeight: 1.75 }}>
            EMFORX Solutions Private Limited is a distinguished startup recognized by Startup India and accredited by the
            Department for Promotion of Industry and Internal Trade (DPIIT) of India. We are proudly associated and
            registered with the Kerala Startup Mission. Our dedication centers on pioneering Human Resources solutions
            through our flagship platforms: the Sabka mobile app and Sabkaworld.com website. We are driven by a mission
            and social commitment to transform the global employment landscape, starting with impactful innovations in
            India.
          </p>
        </article>
      </div>

      {/* About SABKA */}
      <article className="card" style={{ display: 'grid', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="stat-icon" style={{ width: 38, height: 38, background: '#4A277C', color: '#ffffff' }}>
            <Sparkles size={18} />
          </div>
          <h2 style={{ margin: 0, fontSize: 22 }}>About SABKA</h2>
        </div>
        <p style={{ margin: 0, color: 'var(--muted)', lineHeight: 1.75 }}>
          Sabka mobile app and Sabkaworld.com website are the products owned by EMFORX Solutions Private Limited. We aim
          to solve the biggest ever problem faced by the employers and job seekers in our country to find the right
          talent and right employment irrespective of industries and geographies.
        </p>
        <p style={{ margin: 0, color: 'var(--muted)', lineHeight: 1.75 }}>
          We arrange a unique platform in the form of mobile app through which employers and job seekers can easily
          assess each other and arrive fastest decision making on their requirements.
        </p>
        <p style={{ margin: 0, color: 'var(--muted)', lineHeight: 1.75 }}>
          Sabka is completely free to download and the platform is built very user friendly and the search tools are
          capable to give the user what he exactly looking for. We are set to play a vital role in coming days in the
          eradication of unemployment in India in both skilled and unskilled sectors.
        </p>
        <p style={{ margin: 0, color: 'var(--muted)', lineHeight: 1.75 }}>
          Sabka has its own core values and visions. We are starting a mission to change the lives of millions by giving
          them financial independence through employment and we are committed to the growth of industries and prosperity
          of our serving nation&hellip;
        </p>
      </article>

      {/* Core Values + Expansion Plans */}
      <div className="portal-grid">
        <article className="card" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="stat-icon" style={{ width: 38, height: 38, background: 'var(--primary-soft)', color: 'var(--primary-dark)' }}>
              <HeartHandshake size={18} />
            </div>
            <h2 style={{ margin: 0, fontSize: 21 }}>Core Values</h2>
          </div>
          <p style={{ margin: 0, color: 'var(--muted)', lineHeight: 1.75 }}>
            Our core values of excellence, integrity and inclusivity guide everything we do. We are dedicated to
            transforming lives through impactful employment opportunities. Sabka simplifies employment. Join us in
            building a more connected, prosperous and empowered nation.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
            <span className="badge"><CheckCircle2 size={12} /> Excellence</span>
            <span className="badge"><CheckCircle2 size={12} /> Integrity</span>
            <span className="badge"><CheckCircle2 size={12} /> Inclusivity</span>
          </div>
        </article>

        <article className="card" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="stat-icon" style={{ width: 38, height: 38, background: '#4A277C', color: '#ffffff' }}>
              <Globe2 size={18} />
            </div>
            <h2 style={{ margin: 0, fontSize: 21 }}>Expansion Plans</h2>
          </div>
          <p style={{ margin: 0, color: 'var(--muted)', lineHeight: 1.75 }}>
            Our mission is to establish ourselves as the premier recruitment partner for esteemed companies both within
            India and internationally. By offering detailed job information and robust support systems to both job
            seekers and employers, we strive to illuminate the lives of millions by connecting them with available job
            opportunities.
          </p>
          <div style={{ display: 'flex', gap: 10, marginTop: 4, flexWrap: 'wrap' }}>
            <Link href="/login" className="btn btn-primary">Get Started</Link>
            <Link href="/contact" className="btn btn-outline">Contact Sabka</Link>
          </div>
        </article>
      </div>

      {/* Built for Both Sides of Hiring */}
      <section style={{ display: 'grid', gap: 18 }}>
        <div className="section-header" style={{ marginBottom: 4 }}>
          <div>
            <h2 className="section-title" style={{ fontSize: 24 }}>Built for Both Sides of Hiring</h2>
            <p className="section-sub">A guided experience from onboarding to placement</p>
          </div>
        </div>
        <div className="grid">
          <Link href="/cv-builder" className="card card-hover" style={{ display: 'block' }}>
            <div className="stat-icon" style={{ background: '#f3e8ff', color: '#632e75', marginBottom: 14 }}><FileText size={20} /></div>
            <h3 style={{ margin: '0 0 8px' }}>6-Step AI CV Builder &amp; Parser</h3>
            <p style={{ color: 'var(--muted)', fontSize: 14, lineHeight: 1.65, margin: 0 }}>
              Upload a PDF/DOCX or build an ATS-ready resume step by step with AI writing help that never fabricates
              credentials, plus 4 templates and instant PDF print.
            </p>
          </Link>
          <Link href="/employer" className="card card-hover" style={{ display: 'block' }}>
            <div className="stat-icon" style={{ background: '#eef2ff', color: '#4338ca', marginBottom: 14 }}><CheckCircle2 size={20} /></div>
            <h3 style={{ margin: '0 0 8px' }}>Verified Employers Only</h3>
            <p style={{ color: 'var(--muted)', fontSize: 14, lineHeight: 1.65, margin: 0 }}>
              Businesses undergo admin KYC verification before publishing vacancies, reviewing AI-ranked candidates,
              and managing hiring shortlists.
            </p>
          </Link>
          <Link href="/candidate" className="card card-hover" style={{ display: 'block' }}>
            <div className="stat-icon" style={{ background: '#ccfbf1', color: '#0f766e', marginBottom: 14 }}><Sparkles size={20} /></div>
            <h3 style={{ margin: '0 0 8px' }}>Candidate &amp; Application Tracking</h3>
            <p style={{ color: 'var(--muted)', fontSize: 14, lineHeight: 1.65, margin: 0 }}>
              Monitor profile completeness, discover AI-recommended roles, and track applications in real time from
              Applied through Shortlisted and Selected.
            </p>
          </Link>
        </div>
      </section>

      {/* Frequently Asked Questions (AEO / GEO) */}
      <section aria-labelledby="sabka-about-faq-heading" style={{ display: 'grid', gap: 18 }}>
        <JsonLd data={faqJsonLd(SABKA_CORE_FAQS)} />
        <div className="section-header" style={{ marginBottom: 4 }}>
          <div>
            <span className="badge" style={{ marginBottom: 8 }}>
              <HelpCircle size={12} /> Quick Answers · AEO &amp; GEO Verified Facts
            </span>
            <h2 id="sabka-about-faq-heading" className="section-title" style={{ fontSize: 24 }}>
              Frequently Asked Questions
            </h2>
            <p className="section-sub">
              Clear answers about SABKA World, EMFORX Solutions Private Limited, verified hiring, and 6-factor AI matchmaking.
            </p>
          </div>
          <Link href="/help" className="btn btn-outline">
            Full Help Center <ArrowRight size={14} />
          </Link>
        </div>

        <div className="aeo-faq-grid">
          {SABKA_CORE_FAQS.map((item) => (
            <article key={item.question} className="card aeo-faq-card">
              <h3 style={{ margin: '0 0 8px', fontSize: 16.5 }}>{item.question}</h3>
              <p style={{ margin: 0, fontSize: 13.8, color: 'var(--muted)', lineHeight: 1.65 }}>
                {item.answer}
              </p>
            </article>
          ))}
        </div>
      </section>
    </InfoPageShell>
  );
}
