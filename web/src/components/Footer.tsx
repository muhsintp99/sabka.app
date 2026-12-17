'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { AndroidIcon, IosIcon } from '@/components/PlatformIcons';

function FacebookIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M13.5 22v-8.2h2.75l.41-3.2H13.5V8.56c0-.93.26-1.56 1.59-1.56h1.7V4.14c-.3-.04-1.31-.14-2.49-.14-2.46 0-4.15 1.5-4.15 4.26v2.34H7.37v3.2h2.78V22h3.35z" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function XSocialIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function YouTubeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.38.55A3.02 3.02 0 0 0 .5 6.19C0 8.07 0 12 0 12s0 3.93.5 5.81a3.02 3.02 0 0 0 2.12 2.14c1.88.55 9.38.55 9.38.55s7.5 0 9.38-.55a3.02 3.02 0 0 0 2.12-2.14C24 15.93 24 12 24 12s0-3.93-.5-5.81zM9.75 15.57V8.43L15.93 12l-6.18 3.57z" />
    </svg>
  );
}

function LinkedInIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14zm-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75zM6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68zm1.39 9.94v-8.37H5.5v8.37h2.77z" />
    </svg>
  );
}

export function Footer() {
  const pathname = usePathname();
  if (pathname === '/login') {
    return null;
  }

  return (
    <footer className="footer">
      <div className="container">
        {/* 4-Column Modern Footer Grid */}
        <div className="footer-grid">
          {/* Brand + Social Media Icons */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 2,
                  overflow: 'hidden',
                  border: '2px solid #4A277C',
                  boxShadow: '3px 3px 0 #7e22ce',
                  flexShrink: 0,
                }}
              >
                <img src="/logo/logo.jpg" alt="SABKA" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              </div>
              <div>
                <strong style={{ color: '#ffffff', fontSize: 18, display: 'block', lineHeight: 1.1 }}>SABKA</strong>
                <span style={{ fontSize: 11, color: '#94a3b8', letterSpacing: '0.05em' }}>TALENT ECOSYSTEM</span>
              </div>
            </div>
            <p style={{ margin: 0, lineHeight: 1.65, color: '#94a3b8' }}>
              Connecting job seekers and KYC-verified employers through transparent 6-factor AI matching, ATS CV
              generation, and real-time hiring tracking.
            </p>

            {/* Social Media Icons */}
            <div className="footer-social-row" aria-label="Social Media Links">
              <a href="https://www.facebook.com" target="_blank" rel="noopener noreferrer" className="footer-social-btn" aria-label="Facebook" title="Facebook">
                <FacebookIcon />
              </a>
              <a href="https://www.instagram.com" target="_blank" rel="noopener noreferrer" className="footer-social-btn" aria-label="Instagram" title="Instagram">
                <InstagramIcon />
              </a>
              <a href="https://x.com" target="_blank" rel="noopener noreferrer" className="footer-social-btn" aria-label="X" title="X (Twitter)">
                <XSocialIcon />
              </a>
              <a href="https://www.youtube.com" target="_blank" rel="noopener noreferrer" className="footer-social-btn" aria-label="YouTube" title="YouTube">
                <YouTubeIcon />
              </a>
              <a href="https://www.linkedin.com" target="_blank" rel="noopener noreferrer" className="footer-social-btn" aria-label="LinkedIn" title="LinkedIn">
                <LinkedInIcon />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="footer-heading">Quick Links</h4>
            <div className="footer-links">
              <Link href="/" className="footer-link-item">Home <ArrowRight size={12} /></Link>
              <Link href="/about" className="footer-link-item">About Sabka <ArrowRight size={12} /></Link>
              <Link href="/login" className="footer-link-item">Login <ArrowRight size={12} /></Link>
              <Link href="/login?mode=signup" className="footer-link-item">Sign Up <ArrowRight size={12} /></Link>
              <Link href="/support" className="footer-link-item">Support &amp; Guideline <ArrowRight size={12} /></Link>
              <Link href="/cv-builder" className="footer-link-item">AI Resume <ArrowRight size={12} /></Link>
              <Link href="/contact" className="footer-link-item">Contact <ArrowRight size={12} /></Link>
            </div>
          </div>

          {/* More */}
          <div>
            <h4 className="footer-heading">More</h4>
            <div className="footer-links">
              <Link href="/interview-tips" className="footer-link-item">Interview Tips <ArrowRight size={12} /></Link>
              <Link href="/safety-tips" className="footer-link-item">Safety Tips <ArrowRight size={12} /></Link>
              <Link href="/help" className="footer-link-item">Help <ArrowRight size={12} /></Link>
              <Link href="/terms" className="footer-link-item">Terms of Use <ArrowRight size={12} /></Link>
              <Link href="/privacy-policy" className="footer-link-item">Privacy Policy <ArrowRight size={12} /></Link>
              <Link href="/refund-policy" className="footer-link-item">Refund Policy <ArrowRight size={12} /></Link>
              <Link href="/sitemap" className="footer-link-item">Sitemaps <ArrowRight size={12} /></Link>
            </div>
          </div>

          {/* Download Now */}
          <div>
            <h4 className="footer-heading">Download Now</h4>
            <div style={{ display: 'grid', gap: 10 }}>
              <Link href="/download?platform=android" className="footer-store-btn">
                <AndroidIcon size={22} color="#c4b5fd" />
                <div>
                  <div style={{ fontSize: 10.5, color: '#94a3b8', fontWeight: 600 }}>GET IT ON</div>
                  <strong style={{ fontSize: 14.5 }}>Android App</strong>
                </div>
              </Link>
              <Link href="/download?platform=ios" className="footer-store-btn">
                <IosIcon size={22} color="#ffffff" />
                <div>
                  <div style={{ fontSize: 10.5, color: '#94a3b8', fontWeight: 600 }}>DOWNLOAD ON</div>
                  <strong style={{ fontSize: 14.5 }}>iOS App Store</strong>
                </div>
              </Link>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <div>
            <div>Copyright &copy; 2026. Sabka World</div>
            <div style={{ marginTop: 4 }}>
              Owned by{' '}
              <a
                href="https://www.emforx.com"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: '#e2e8f0', textDecoration: 'underline', fontWeight: 600 }}
              >
                EmforX solutions private limited
              </a>{' '}
              | All rights reserved.
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
