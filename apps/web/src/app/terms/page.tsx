import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Terms of Service' };

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="mb-2 text-3xl font-bold text-slate-100">Terms of Service</h1>
      <p className="mb-8 text-sm text-slate-500">Last updated: January 1, 2025 — Version 1.0</p>

      <div className="prose prose-invert prose-sm max-w-none space-y-6 text-slate-300">
        <section>
          <h2 className="text-lg font-semibold text-slate-100">1. Acceptance of Terms</h2>
          <p>By accessing or using SandMarket, you agree to be bound by these Terms of Service. If you do not agree, do not use the platform. You must be at least 18 years old to use this service.</p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-100">2. Platform Description</h2>
          <p>SandMarket is a peer-to-peer secondary marketplace for S&box cosmetic items. We facilitate transactions between users but are not a party to any individual sale. We are not affiliated with Facepunch Studios, Valve Corporation, or Steam.</p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-100">3. Platform Fees</h2>
          <p>SandMarket charges a 2% platform fee on every successfully completed sale. This fee is deducted from the seller's proceeds. No fee is charged on failed or refunded transactions.</p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-100">4. Wallet and Funds</h2>
          <p>Funds deposited into your SandMarket wallet are held for use on the platform. Withdrawals are subject to compliance review. SandMarket is not a bank and wallet balances are not insured by the FDIC or any equivalent body.</p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-100">5. Prohibited Activities</h2>
          <p>You may not use SandMarket for money laundering, fraud, market manipulation, or any illegal purpose. Accounts found engaging in prohibited activities will be suspended and funds may be frozen pending investigation.</p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-100">6. Disputes</h2>
          <p>In the event of a dispute between buyer and seller, SandMarket's decision on resolution is final. We reserve the right to refund buyers or release funds to sellers based on our investigation.</p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-100">7. Limitation of Liability</h2>
          <p>SandMarket is provided "as is." To the maximum extent permitted by law, we are not liable for any indirect, incidental, or consequential damages arising from your use of the platform.</p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-100">8. Contact</h2>
          <p>Questions? Contact us at <a href="mailto:legal@example.com" className="text-sand-400 hover:text-sand-300">legal@example.com</a></p>
        </section>
      </div>
    </div>
  );
}
