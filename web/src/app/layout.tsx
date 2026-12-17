import type { Metadata } from 'next';
import { FloatingActions } from '@/components/FloatingActions';
import { Footer } from '@/components/Footer';
import { JsonLd } from '@/components/JsonLd';
import { Navbar } from '@/components/Navbar';
import { BRAND_FULL_NAME, COMPANY_NAME, organizationJsonLd, SITE_NAME, SITE_URL, websiteJsonLd } from '@/lib/seo';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} | Employment Made Easier — AI Jobs & Hiring Platform`,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    'SABKA (Sabkaworld.com) by EMFORX Solutions Private Limited connects job seekers and KYC-verified employers across India with 6-factor explainable AI matching and a 6-Step AI CV Builder.',
  keywords: [
    'SABKA',
    'Sabka World',
    'Sabka job app',
    'jobs in Kerala',
    'jobs in India',
    'AI job matching',
    'AI CV Builder',
    'ATS resume builder',
    'verified employers India',
    'EMFORX Solutions Private Limited',
  ],
  authors: [{ name: COMPANY_NAME, url: 'https://www.emforx.com' }],
  creator: COMPANY_NAME,
  publisher: COMPANY_NAME,
  applicationName: BRAND_FULL_NAME,
  category: 'Employment & Recruitment',
  icons: { icon: '/logo/logo.jpg', apple: '/logo/logo.jpg' },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: SITE_URL,
    siteName: SITE_NAME,
    title: `${SITE_NAME} | Employment Made Easier — AI Jobs & Hiring Platform`,
    description:
      'Discover verified job openings across India, check or build an ATS resume with AI, and hire faster with transparent 6-factor compatibility scoring.',
    images: [{ url: '/logo/logo.jpg', width: 512, height: 512, alt: 'SABKA Logo' }],
  },
  twitter: {
    card: 'summary',
    title: `${SITE_NAME} | Where Talent Meets Opportunity`,
    description: 'AI-powered employment & verified hiring ecosystem by EMFORX Solutions Private Limited.',
    images: ['/logo/logo.jpg'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-snippet': -1,
      'max-image-preview': 'large',
      'max-video-preview': -1,
    },
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <meta name="geo.region" content="IN-KL" />
        <meta name="geo.placename" content="Kerala, India" />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('sabka-theme');if(t==='light'||t==='dark'){document.documentElement.dataset.theme=t;}}catch(e){}",
          }}
        />
        <JsonLd data={organizationJsonLd()} />
        <JsonLd data={websiteJsonLd()} />
      </head>
      <body suppressHydrationWarning>
        <Navbar />

        {children}

        <Footer />
        <FloatingActions />
      </body>
    </html>
  );
}
