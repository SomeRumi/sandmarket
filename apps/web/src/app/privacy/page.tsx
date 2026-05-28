import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Privacy Policy' };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="mb-2 text-3xl font-bold text-slate-100">Privacy Policy</h1>
      <p className="mb-8 text-sm text-slate-500">Last updated: January 1, 2025 — Version 1.0</p>

      <div className="space-y-6 text-slate-300">
        {[
          {
            title: '1. Information We Collect',
            body: 'We collect your Steam profile information (username, Steam ID, avatar) when you sign in. We collect transaction data, wallet activity, IP addresses, and device information for security and compliance purposes.',
          },
          {
            title: '2. How We Use Your Information',
            body: 'We use your information to operate the marketplace, process transactions, prevent fraud, comply with legal obligations, and improve our services. We do not sell your personal data to third parties.',
          },
          {
            title: '3. Payment Data',
            body: 'Payment processing is handled by Stripe. SandMarket does not store full card numbers. We store transaction records and amounts for accounting and compliance purposes.',
          },
          {
            title: '4. Data Retention',
            body: 'Transaction records and ledger entries are retained for a minimum of 7 years for financial compliance purposes. Account data is retained while your account is active and for 3 years after closure.',
          },
          {
            title: '5. Your Rights',
            body: 'Depending on your jurisdiction, you may have the right to access, correct, or delete your personal data. Contact us at privacy@example.com to exercise these rights.',
          },
          {
            title: '6. Cookies',
            body: 'We use essential cookies for session management and authentication. We do not use advertising cookies or sell data to advertisers.',
          },
          {
            title: '7. Security',
            body: 'We use industry-standard security measures including encryption at rest and in transit, access controls, and regular security audits.',
          },
          {
            title: '8. Contact',
            body: 'Privacy questions: privacy@example.com',
          },
        ].map(({ title, body }) => (
          <section key={title}>
            <h2 className="mb-2 text-lg font-semibold text-slate-100">{title}</h2>
            <p className="text-sm leading-relaxed">{body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
