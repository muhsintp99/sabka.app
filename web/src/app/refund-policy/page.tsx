import type { Metadata } from 'next';
import Link from 'next/link';
import { InfoPageShell } from '@/components/InfoPageShell';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Refund & Cancellation Policy',
  description: 'Refund, billing reconciliation, and cancellation terms for SABKA subscriptions and employer featured job boosts.',
  path: '/refund-policy',
});

const REFUND_CLAUSES = [
  {
    title: '1. Subscription Plans & Featured Job Boosts',
    body: 'Paid candidate memberships (Pro Plans) and employer hiring/featured job boost packages activate digital platform entitlements immediately upon successful payment gateway confirmation.',
  },
  {
    title: '2. Duplicate Charges & Failed Transactions',
    body: 'If your bank/UPI account was debited for an initiated or failed transaction where the subscription or boost was not activated, the transaction is reconciled and refunded automatically or via manual finance audit within 5–7 business days.',
  },
  {
    title: '3. Cancellation & Eligibility Window',
    body: 'For unused employer packages or erroneous duplicate renewals, raise a Billing Support Request within 48 hours of payment with your order/transaction ID. Partially consumed job boosts or completed hiring plans are generally non-refundable unless required by applicable law.',
  },
  {
    title: '4. How to Request a Refund Review',
    body: 'Submit your transaction reference, registered mobile number, and payment date on the SABKA Support Desk. Our Finance team reviews billing logs directly and issues approved refunds back to the original payment instrument.',
  },
];

export default function RefundPolicyPage() {
  return (
    <InfoPageShell
      badge="Billing & Commercial Policy"
      title="Refund & Cancellation Policy"
      subtitle="Transparent refund terms for Candidate Pro memberships, Employer subscription plans, and Featured Boost transactions on Sabka World."
    >
      <div className="card" style={{ display: 'grid', gap: 18 }}>
        {REFUND_CLAUSES.map((c) => (
          <div key={c.title} style={{ paddingBottom: 14, borderBottom: '1px solid var(--border)' }}>
            <h2 style={{ margin: '0 0 6px', fontSize: 17 }}>{c.title}</h2>
            <p style={{ margin: 0, color: 'var(--muted)', fontSize: 14, lineHeight: 1.7 }}>{c.body}</p>
          </div>
        ))}
        <div>
          <Link href="/support" className="btn btn-primary">Submit Billing / Refund Request</Link>
        </div>
      </div>
    </InfoPageShell>
  );
}
