import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-auto border-t border-dark-700 bg-dark-950">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          <div className="col-span-2 md:col-span-1">
            <Link href="/" className="flex items-center gap-2 font-bold">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-sand-400 to-sand-600">
                <ShoppingBag size={14} className="text-dark-950" />
              </div>
              <span className="text-gradient">SandMarket</span>
            </Link>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              The premier secondary market for S&box cosmetics. Buy and sell peer-to-peer with real money.
            </p>
          </div>
          {[
            { title: 'Marketplace', links: [{ href: '/market', label: 'Browse Market' }, { href: '/collections', label: 'Collections' }, { href: '/trending', label: 'Trending' }] },
            { title: 'Account', links: [{ href: '/dashboard', label: 'Dashboard' }, { href: '/wallet', label: 'Wallet' }, { href: '/sell', label: 'Sell Items' }] },
            { title: 'Company', links: [{ href: '/faq', label: 'FAQ' }, { href: '/terms', label: 'Terms of Service' }, { href: '/privacy', label: 'Privacy Policy' }, { href: '/support', label: 'Support' }] },
          ].map((group) => (
            <div key={group.title}>
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">{group.title}</h3>
              <ul className="space-y-2">
                {group.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-sm text-slate-400 transition-colors hover:text-slate-200">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-dark-700 pt-6 sm:flex-row">
          <p className="text-xs text-slate-600">© {new Date().getFullYear()} SandMarket. Not affiliated with Facepunch Studios.</p>
          <p className="text-xs text-slate-600">All trades involve real money. Trade responsibly.</p>
        </div>
      </div>
    </footer>
  );
}
