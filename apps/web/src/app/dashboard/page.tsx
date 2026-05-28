'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { formatPrice, formatRelativeTime, cn, orderStatusColor } from '@/lib/utils';
import { Skeleton, Card, StatCard, Badge, Button, EmptyState } from '@/components/ui';
import { Wallet, TrendingUp, ShoppingBag, ArrowUpRight, ArrowDownRight, Plus, Package } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore();
  const router = useRouter();
  useEffect(() => { if (!isAuthenticated) router.replace('/auth/login'); }, [isAuthenticated]);
  if (!isAuthenticated) return null;
  return <>{children}</>;
}

export default function DashboardPage() {
  const { user } = useAuthStore();

  const { data: walletData, isLoading: walletLoading } = useQuery({ queryKey: ['wallet'], queryFn: () => api.wallet.get() });
  const { data: walletStats } = useQuery({ queryKey: ['wallet', 'stats'], queryFn: () => api.wallet.stats() });
  const { data: listingsData } = useQuery({ queryKey: ['myListings'], queryFn: () => api.listings.myListings({ limit: 5 }) });
  const { data: purchasesData } = useQuery({ queryKey: ['purchases'], queryFn: () => api.orders.purchases({ limit: 5 }) });
  const { data: salesData } = useQuery({ queryKey: ['sales'], queryFn: () => api.orders.sales({ limit: 5 }) });
  const { data: txData } = useQuery({ queryKey: ['transactions'], queryFn: () => api.wallet.transactions({ limit: 8 }) });

  const wallet = walletData?.data;
  const listings = listingsData?.data ?? [];
  const purchases = purchasesData?.data ?? [];
  const sales = salesData?.data ?? [];
  const transactions = txData?.data ?? [];
  const stats = walletStats?.data;

  return (
    <RequireAuth>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-100">Dashboard</h1>
            <p className="text-sm text-slate-500">Welcome back, {user?.username ?? '…'}</p>
          </div>
          <div className="flex gap-2">
            <Link href="/sell"><Button variant="secondary" size="sm"><Plus size={14} /> List Item</Button></Link>
            <Link href="/wallet/deposit"><Button size="sm"><ArrowDownRight size={14} /> Deposit</Button></Link>
          </div>
        </div>

        {/* Wallet overview */}
        <section className="mb-8">
          {walletLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => <div key={i} className="card-dark p-4 space-y-2"><Skeleton className="h-3 w-20" /><Skeleton className="h-7 w-24" /></div>)}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatCard label="Available Balance" value={wallet ? formatPrice(wallet.availableBalance) : '—'} />
              <StatCard label="Total Bought" value={stats ? formatPrice(stats.totalBought) : '—'} />
              <StatCard label="Total Earned" value={stats ? formatPrice(stats.totalSold) : '—'} />
              <StatCard label="Fees Paid" value={stats ? formatPrice(stats.totalFees) : '—'} />
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Left column */}
          <div className="space-y-6 lg:col-span-2">
            {/* Active listings */}
            <Card>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-300">Active Listings</h2>
                <Link href="/listings/manage" className="text-xs text-sand-400 hover:text-sand-300">View all →</Link>
              </div>
              {listings.length === 0 ? (
                <EmptyState icon={Package} title="No active listings" action={<Link href="/sell"><Button size="sm" variant="secondary">List an item</Button></Link>} />
              ) : (
                <div className="divide-y divide-dark-700">
                  {listings.map((l: any) => (
                    <div key={l.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-dark-700">
                        <Image src={l.item.thumbnailUrl || l.item.imageUrl || '/placeholder.png'} alt={l.item.name} width={40} height={40} className="h-full w-full object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-200">{l.item.name}</p>
                        <p className="text-xs text-slate-500">{l.viewCount} views</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-sand-400">{formatPrice(l.priceUsd)}</p>
                        <p className="text-xs text-slate-500">Proceeds: {formatPrice(l.sellerProceeds)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Recent purchases */}
            <Card>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-300">Recent Purchases</h2>
                <Link href="/purchases" className="text-xs text-sand-400 hover:text-sand-300">View all →</Link>
              </div>
              {purchases.length === 0 ? (
                <EmptyState icon={ShoppingBag} title="No purchases yet" action={<Link href="/market"><Button size="sm" variant="secondary">Browse market</Button></Link>} />
              ) : (
                <div className="divide-y divide-dark-700">
                  {purchases.map((o: any) => (
                    <Link key={o.id} href={`/orders/${o.id}`} className="flex items-center gap-3 py-3 transition-colors hover:bg-dark-800/40 first:pt-0 last:pb-0">
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-dark-700">
                        <Image src={o.listing?.item?.thumbnailUrl || '/placeholder.png'} alt="" width={40} height={40} className="h-full w-full object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-200">{o.listing?.item?.name}</p>
                        <p className={cn('text-xs', orderStatusColor(o.status))}>{o.status.replace(/_/g, ' ')}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-slate-200">{formatPrice(o.priceUsd)}</p>
                        <p className="text-xs text-slate-500">{formatRelativeTime(o.createdAt)}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Right column */}
          <div className="space-y-4">
            {/* Quick actions */}
            <Card>
              <h2 className="mb-3 text-sm font-semibold text-slate-300">Quick Actions</h2>
              <div className="space-y-2">
                {[
                  { href: '/wallet/deposit', icon: ArrowDownRight, label: 'Deposit Funds', color: 'text-green-400' },
                  { href: '/wallet/withdraw', icon: ArrowUpRight, label: 'Withdraw Funds', color: 'text-blue-400' },
                  { href: '/sell', icon: TrendingUp, label: 'List Item for Sale', color: 'text-sand-400' },
                  { href: '/market', icon: ShoppingBag, label: 'Browse Market', color: 'text-purple-400' },
                ].map(({ href, icon: Icon, label, color }) => (
                  <Link key={href} href={href} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors hover:bg-dark-800">
                    <Icon size={16} className={color} />
                    <span className="text-slate-300">{label}</span>
                  </Link>
                ))}
              </div>
            </Card>

            {/* Recent transactions */}
            <Card>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-300">Transactions</h2>
                <Link href="/wallet" className="text-xs text-sand-400 hover:text-sand-300">View all →</Link>
              </div>
              {transactions.length === 0 ? (
                <p className="text-xs text-slate-600">No transactions yet</p>
              ) : (
                <div className="space-y-2">
                  {transactions.map((tx: any) => (
                    <div key={tx.id} className="flex items-center justify-between text-xs">
                      <div>
                        <p className="text-slate-300 capitalize">{tx.type.replace(/_/g, ' ').toLowerCase()}</p>
                        <p className="text-slate-600">{formatRelativeTime(tx.createdAt)}</p>
                      </div>
                      <span className={cn('font-semibold', tx.amount > 0 ? 'text-green-400' : 'text-red-400')}>
                        {tx.amount > 0 ? '+' : ''}{formatPrice(Math.abs(tx.amount))}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    </RequireAuth>
  );
}
