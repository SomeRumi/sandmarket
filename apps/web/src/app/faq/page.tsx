import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'FAQ — Frequently Asked Questions' };

const FAQS = [
  {
    q: 'What is SandMarket?',
    a: 'SandMarket is a peer-to-peer secondary marketplace where S&box players can buy and sell cosmetic items using real money. It solves the problem of cosmetic value being "trapped" inside the Steam ecosystem with no easy way to cash out.',
  },
  {
    q: 'How does the buying process work?',
    a: 'Deposit funds into your SandMarket wallet using a credit or debit card. Browse the market, find an item you want, and click "Buy Now." Your payment is held in escrow while the item is transferred. Once delivery is confirmed, the seller receives their proceeds and you keep the item.',
  },
  {
    q: 'How does selling work?',
    a: 'Sync your S&box inventory, select an item, set your price, and publish your listing. When a buyer purchases it, the item is transferred and you receive the sale price minus the 2% platform fee directly to your SandMarket wallet. Withdraw to your bank at any time.',
  },
  {
    q: 'What is the platform fee?',
    a: 'SandMarket charges a 2% fee on every successfully completed sale, deducted from the seller\'s proceeds. There is no fee for buyers. There is no fee on failed or refunded transactions.',
  },
  {
    q: 'How do I withdraw my earnings?',
    a: 'Go to Wallet → Withdraw. Enter your bank account details and the amount you want to withdraw. Withdrawals are reviewed by our team (usually within 1 business day) before being sent. The minimum withdrawal is $10.',
  },
  {
    q: 'What happens if a trade fails?',
    a: 'If an item transfer fails for any reason, your payment is automatically refunded to your SandMarket wallet. You will receive a notification and can attempt to buy the same or a different item.',
  },
  {
    q: 'How long do transfers take?',
    a: 'Most item transfers complete within a few minutes. If a transfer takes longer than 30 minutes, it is automatically cancelled and your payment is refunded.',
  },
  {
    q: 'What if I have a dispute with a seller/buyer?',
    a: 'Open a dispute from your order page. Our support team will review the evidence from both parties and make a binding decision. Funds remain in escrow until the dispute is resolved.',
  },
  {
    q: 'Is SandMarket affiliated with Facepunch Studios?',
    a: 'No. SandMarket is an independent third-party marketplace and is not affiliated with, endorsed by, or operated by Facepunch Studios or Valve Corporation.',
  },
  {
    q: 'What currencies are supported?',
    a: 'SandMarket currently supports USD. All prices and wallet balances are in US Dollars.',
  },
  {
    q: 'Can I list any S&box item?',
    a: 'You can list any S&box cosmetic item that is tradable and marketable. Items with active cooldowns or lock states cannot be listed until the restriction lifts.',
  },
  {
    q: 'How is my payment information protected?',
    a: 'Payment processing is handled by Stripe, a PCI-DSS compliant payment processor. SandMarket does not store card numbers. Your financial data is protected by Stripe\'s industry-leading security.',
  },
];

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="mb-10">
        <h1 className="text-3xl font-bold text-slate-100">Frequently Asked Questions</h1>
        <p className="mt-2 text-slate-500">Everything you need to know about buying and selling on SandMarket.</p>
      </div>

      <div className="space-y-4">
        {FAQS.map(({ q, a }) => (
          <details key={q} className="group rounded-xl border border-dark-700 bg-dark-900/60">
            <summary className="flex cursor-pointer items-center justify-between px-5 py-4 text-sm font-semibold text-slate-200 hover:text-sand-400 transition-colors list-none">
              {q}
              <span className="ml-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180">
                <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </span>
            </summary>
            <div className="border-t border-dark-700 px-5 py-4">
              <p className="text-sm leading-relaxed text-slate-400">{a}</p>
            </div>
          </details>
        ))}
      </div>

      <div className="mt-10 rounded-xl border border-dark-700 bg-dark-900/60 px-6 py-5 text-center">
        <p className="text-sm text-slate-400">
          Still have questions?{' '}
          <a href="/support" className="font-medium text-sand-400 hover:text-sand-300 underline">
            Contact support
          </a>
        </p>
      </div>
    </div>
  );
}
