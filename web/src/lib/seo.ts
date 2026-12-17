import type { Metadata } from 'next';

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.sabkaworld.com').replace(/\/$/, '');
export const SITE_NAME = 'SABKA';
export const BRAND_FULL_NAME = 'SABKA World — Employment Made Easier';
export const COMPANY_NAME = 'EMFORX Solutions Private Limited';
export const SUPPORT_EMAIL = 'support@sabkaworld.com';
export const SUPPORT_PHONE = '+91-81398-92555';

export interface FaqEntry {
  question: string;
  answer: string;
}

export const SABKA_CORE_FAQS: FaqEntry[] = [
  {
    question: 'What is SABKA and who owns Sabka World?',
    answer:
      'SABKA (Sabka mobile app and Sabkaworld.com) is a free-to-access AI employment and hiring platform owned by EMFORX Solutions Private Limited, a Startup India (DPIIT) accredited company registered with the Kerala Startup Mission.',
  },
  {
    question: 'How does SABKA AI matchmaking work for jobs and candidates?',
    answer:
      'SABKA uses explainable 6-factor scoring across Skills Match, Experience, Qualifications, Location and Work Mode, Salary Fit, and Career Preferences—always explaining matched strengths and gaps while keeping final hiring decisions in human hands.',
  },
  {
    question: 'Is SABKA free for job seekers and how do I build an ATS CV?',
    answer:
      'Yes. Job seekers can register free via mobile OTP, browse verified employers across India, upload an existing PDF or DOCX CV for instant document verification, or generate and export an ATS-friendly resume in the 6-Step AI CV Builder.',
  },
  {
    question: 'Are employers and job vacancies verified on SABKA?',
    answer:
      'Employers submit company registration details in the Employer Recruitment Hub and vacancies undergo KYC and moderation review so candidates see verified companies and clear salary, qualification, and location criteria.',
  },
  {
    question: 'Where does SABKA operate and what industries are supported?',
    answer:
      'Based in Kerala, India with nationwide coverage across Bengaluru, Chennai, Mumbai, Hyderabad, Delhi NCR, and UAE/international partners, SABKA connects skilled and unskilled talent across IT, Accounting, Healthcare, Sales, Logistics, Technical, and Hospitality roles.',
  },
];

export function absoluteUrl(path = '/'): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${SITE_URL}${clean}`;
}

export function buildPageMetadata({
  title,
  description,
  path = '/',
  keywords = [],
  noIndex = false,
}: {
  title: string;
  description: string;
  path?: string;
  keywords?: string[];
  noIndex?: boolean;
}): Metadata {
  const canonicalUrl = absoluteUrl(path);
  return {
    title,
    description,
    keywords: [
      'SABKA',
      'Sabka World',
      'jobs in India',
      'Kerala jobs',
      'AI CV Builder',
      'ATS resume builder',
      'verified employers',
      'EMFORX Solutions',
      ...keywords,
    ],
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: 'website',
      url: canonicalUrl,
      siteName: SITE_NAME,
      title,
      description,
      locale: 'en_IN',
      images: [
        {
          url: '/logo/logo.jpg',
          width: 512,
          height: 512,
          alt: `${SITE_NAME} Logo`,
        },
      ],
    },
    twitter: {
      card: 'summary',
      title,
      description,
      images: ['/logo/logo.jpg'],
    },
    robots: noIndex
      ? { index: false, follow: false }
      : {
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
}

export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: BRAND_FULL_NAME,
    alternateName: ['SABKA', 'Sabka World', 'Sabka App'],
    url: SITE_URL,
    logo: absoluteUrl('/logo/logo.jpg'),
    description:
      'AI-powered employment and verified hiring platform connecting job seekers and KYC-verified employers across India through transparent 6-factor AI matching and ATS CV creation.',
    parentOrganization: {
      '@type': 'Organization',
      name: COMPANY_NAME,
      url: 'https://www.emforx.com',
      award: [
        'Startup India Recognized Startup (DPIIT)',
        'Registered with Kerala Startup Mission (KSUM)',
      ],
    },
    areaServed: {
      '@type': 'Country',
      name: 'India',
    },
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: SUPPORT_EMAIL,
        telephone: SUPPORT_PHONE,
        areaServed: 'IN',
        availableLanguage: ['English', 'Malayalam', 'Hindi'],
      },
    ],
  };
}

export function websiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    alternateName: 'Sabka World',
    url: SITE_URL,
    inLanguage: 'en-IN',
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${SITE_URL}/jobs?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function faqJsonLd(faqs: FaqEntry[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

function mapEmploymentType(jobType?: string | null): string {
  const low = String(jobType || '').toLowerCase();
  if (low.includes('part')) return 'PART_TIME';
  if (low.includes('contract')) return 'CONTRACTOR';
  if (low.includes('intern')) return 'INTERN';
  if (low.includes('temp')) return 'TEMPORARY';
  return 'FULL_TIME';
}

export function jobPostingJsonLd(job: any) {
  const companyName = job?.company_name || 'Verified Employer';
  const loc =
    job?.vacancy_location_name ||
    [job?.company_district, job?.company_state].filter(Boolean).join(', ') ||
    'India';

  const schema: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: job?.job_role || 'Verified Job Opening',
    description: job?.job_description || `${job?.job_role || 'Opening'} at ${companyName} in ${loc}.`,
    datePosted: job?.created_at ? String(job.created_at).slice(0, 10) : undefined,
    validThrough: job?.expire_on ? String(job.expire_on).slice(0, 10) : undefined,
    employmentType: mapEmploymentType(job?.job_type),
    hiringOrganization: {
      '@type': 'Organization',
      name: companyName,
      logo: job?.company_logo ? absoluteUrl('/logo/logo.jpg') : undefined,
    },
    jobLocation: {
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        addressLocality: job?.company_district || loc,
        addressRegion: job?.company_state || 'Kerala',
        addressCountry: 'IN',
      },
    },
    url: absoluteUrl(`/jobs/${job?.id}`),
  };

  if (job?.annual_salary && Number(job.annual_salary) > 0) {
    schema.baseSalary = {
      '@type': 'MonetaryAmount',
      currency: 'INR',
      value: {
        '@type': 'QuantitativeValue',
        value: Number(job.annual_salary),
        unitText: 'YEAR',
      },
    };
  }

  if (job?.education_name) {
    schema.educationRequirements = {
      '@type': 'EducationalOccupationalCredential',
      credentialCategory: job.education_name,
    };
  }

  return schema;
}
