'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatPrice, formatDate, rarityBadgeClass, cn, generateIdempotencyKey, orderStatusColor } from '@/lib/utils';
import { useAuthStore } from '@/store/auth.store';
import { Badge, Button, Skeleton, Card, StatCard } from '@/components/ui';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Shield, Clock, TrendingUp, User, AlertTriangle, CheckCircle, ShoppingBag } from 'lucide-react';
import toast from 'react-hot-toast';

function PriceChart({ data }: { data: any[] }) {
  if (!data || data.length < 2) return <div className="flex h-32 items-center justify-center text-sm text-slate-600">Not enough data</div>;
  return (
    <ResponsiveContainer width="100%" height={120}>
      <LineChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
        <XAxis dataKey="recordedAt" tickFormatter={(v) => new Date(v).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} tick={{ fontSize: 10, fill: '#64748b' }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
        <YAxis tickFormatter={(v) => `$${(v / 100).toFixed(0)}`} tick={{ fontSize: 10, fill: '#64748b' }} tickLine={false} axisLine={false} width={40} />
        <Tooltip formatter={(v: any) => formatPrice(v)} labelFormatter={(l) => formatDate(l)} contentStyle={{ background: 'rgb(14 14 26)', border: '1px solid rgb(30 30 66)', borderRadius: 8, fontSize: 12 }} />
        <Line type="monotone" dataKey="price" stroke="rgb(240 162 50)" strokeWidth={2} dot={false} activeDot={{ r: 4, fill: 'rgb(240 162 50)' }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export default function ListingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isAuthenticated, user } = useAuthStore();
  const [showConfirm, setShowConfirm] = useState(false);

  const { data: listingData, isLoading } = useQuery({
    queryKey: ['listing', id],
    queryFn: () => api.listings.get(id),
  });

  const { data: walletData } = useQuery({
    queryKey: ['wallet'],
    queryFn: () => api.wallet.get(),
    enabled: isAuthenticated,
  });

  const listing = listingData?.data;
  const wallet = walletData?.data;
  const balance = wallet?.availableBalance ?? 0;
  const canAfford = listing ? balance >= listing.priceUsd : false;
  const isSeller = listing && user?.id === listing.sellerId;

  const buyMutation = useMutation({
    mutationFn: () => api.orders.create(id, generateIdempotencyKey()),
    onSuccess: (data) => {
      toast.success('Purchase initiated! Item transfer in progress.');
      queryClient.invalidateQueries({ queryKey: ['wallet'] });
      queryClient.invalidateQueries({ queryKey: ['listing', id] });
      router.push(`/orders/${data.data.id}`);
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message ?? 'Purchase failed');
      setShowConfirm(false);
    },
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Skeleton className="aspect-square w-full rounded-xl" />
          <div className="space-y-4">
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-6 w-1/3" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-col items-center justify-center py-24">
          <ShoppingBag size={40} className="mb-4 text-slate-600" />
          <p className="text-xl font-semibold text-slate-300">Listing not found</p>
          <Link href="/market" className="mt-4 text-sand-400 hover:text-sand-300">← Back to market</Link>
        </div>
      </div>
    );
  }

  const { item, seller } = listing;
  const fee = listing.platformFee;
  const proceeds = listing.sellerProceeds;
  const priceHistory = item.priceHistory ?? [];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <nav className="mb-6 flex items-center gap-2 text-sm text-slate-500">
        <Link href="/market" className="hover:text-slate-300">Market</Link>
        <span>/</span>
        {item.category && <><Link href={`/market?category=${item.category.slug}`} className="hover:text-slate-300">{item.category.name}</Link><span>/</span></>}
        <span className="text-slate-300">{item.name}</span>
      </nav>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-5">
        {/* Left — image + details */}
        <div className="space-y-4 lg:col-span-3">
          <div className="relative aspect-square overflow-hidden rounded-2xl border border-dark-700 bg-dark-800">
            <Image src={item.imageUrl || '/placeholder.png'} alt={item.name} fill className="object-contain p-8" sizes="(max-width:1024px) 100vw, 60vw" />
            <div className="absolute left-3 top-3">
              <span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', rarityBadgeClass(item.rarity))}>
                {item.rarity}
              </span>
            </div>
            <div className={cn('absolute right-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold',
              listing.status === 'ACTIVE' ? 'bg-green-900/60 text-green-300' :
              listing.status === 'RESERVED' ? 'bg-yellow-900/60 text-yellow-300' :
              listing.status === 'SOLD' ? 'bg-slate-700/60 text-slate-400' : 'bg-dark-700 text-slate-400'
            )}>
              {listing.status}
            </div>
          </div>

          {/* Item details */}
          <Card>
            <h3 className="mb-3 text-sm font-semibold text-slate-300">Item Details</h3>
            <div className="space-y-2 text-sm">
              {[
                { label: 'Name', value: item.name },
                { label: 'Rarity', value: item.rarity },
                { label: 'Type', value: item.type ?? 'Cosmetic' },
                { label: 'Collection', value: item.collection?.name ?? '—' },
                { label: 'Category', value: item.category?.name ?? '—' },
                { label: 'Total Sales', value: item.totalSales?.toLocaleString() ?? '0' },
              ].map(({ label, value }) => (
                <div key={label} className="flex items-center justify-between">
                  <span className="text-slate-500">{label}</span>
                  <span className="text-slate-200">{value}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* Price history */}
          <Card>
            <h3 className="mb-3 text-sm font-semibold text-slate-300">30-Day Price History</h3>
            <PriceChart data={priceHistory} />
            {item.avgSalePrice && (
              <div className="mt-3 flex gap-4 text-xs text-slate-500">
                <span>Avg: <span className="text-slate-300">{formatPrice(item.avgSalePrice)}</span></span>
                <span>Last sold: <span className="text-slate-300">{item.lastSalePrice ? formatPrice(item.lastSalePrice) : '—'}</span></span>
                <span>Sales: <span className="text-slate-300">{item.totalSales ?? 0}</span></span>
              </div>
            )}
          </Card>
        </div>

        {/* Right — buy panel */}
        <div className="space-y-4 lg:col-span-2">
          <div>
            <h1 className="text-2xl font-bold text-slate-100">{item.name}</h1>
            {item.collection && <p className="text-sm text-slate-500">{item.collection.name}</p>}
          </div>

          <div className="text-4xl font-bold text-sand-400">{formatPrice(listing.priceUsd)}</div>

          {/* Fee breakdown */}
          <Card className="text-sm">
            <div className="space-y-2">
              <div className="flex justify-between text-slate-400">
                <span>Item price</span><span>{formatPrice(listing.priceUsd)}</span>
              </div>
              {!isSeller && (
                <div className="flex justify-between font-semibold text-slate-200 border-t border-dark-700 pt-2">
                  <span>You pay</span><span>{formatPrice(listing.priceUsd)}</span>
                </div>
              )}
              {isSeller && (
                <>
                  <div className="flex justify-between text-slate-400">
                    <span>Platform fee (2%)</span><span>-{formatPrice(fee)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-green-400 border-t border-dark-700 pt-2">
                    <span>You receive</span><span>{formatPrice(proceeds)}</span>
                  </div>
                </>
              )}
            </div>
          </Card>

          {/* Action area */}
          {listing.status === 'ACTIVE' && !isSeller && (
            <>
              {isAuthenticated ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-lg border border-dark-700 bg-dark-800 px-3 py-2 text-sm">
                    <span className="text-slate-400">Your balance</span>
                    <span className={cn('font-semibold', canAfford ? 'text-green-400' : 'text-red-400')}>
                      {formatPrice(balance)}
                    </span>
                  </div>
                  {!canAfford && (
                    <div className="flex items-start gap-2 rounded-lg border border-yellow-700/40 bg-yellow-900/20 px-3 py-2 text-sm text-yellow-300">
                      <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                      <span>Insufficient balance. <Link href="/wallet/deposit" className="underline">Deposit funds</Link></span>
                    </div>
                  )}
                  {!showConfirm ? (
                    <Button className="w-full" size="lg" disabled={!canAfford || listing.status !== 'ACTIVE'} onClick={() => setShowConfirm(true)}>
                      Buy Now for {formatPrice(listing.priceUsd)}
                    </Button>
                  ) : (
                    <div className="space-y-2 rounded-xl border border-sand-600/30 bg-sand-500/5 p-4">
                      <p className="text-sm font-semibold text-slate-200">Confirm purchase?</p>
                      <p className="text-xs text-slate-400">
                        {formatPrice(listing.priceUsd)} will be deducted from your wallet. Item transfer begins immediately.
                      </p>
                      <div className="flex gap-2">
                        <Button className="flex-1" onClick={() => buyMutation.mutate()} loading={buyMutation.isPending}>
                          Confirm
                        </Button>
                        <Button variant="secondary" className="flex-1" onClick={() => setShowConfirm(false)}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <Link href="/auth/login" className="block w-full">
                  <Button className="w-full" size="lg">Sign in to Buy</Button>
                </Link>
              )}
            </>
          )}

          {listing.status === 'SOLD' && (
            <div className="flex items-center gap-2 rounded-lg border border-slate-700/40 bg-slate-800/30 px-4 py-3 text-sm text-slate-400">
              <CheckCircle size={16} />
              This item has been sold
            </div>
          )}

          {isSeller && listing.status === 'ACTIVE' && (
            <div className="rounded-xl border border-dark-700 bg-dark-900/60 p-4 text-sm text-slate-400">
              This is your listing.
              <Link href="/dashboard" className="ml-1 text-sand-400 underline">Manage it in your dashboard.</Link>
            </div>
          )}

          {/* Trust signals */}
          <div className="space-y-2">
            {[
              { icon: Shield, text: 'Escrow-protected transaction' },
              { icon: Clock, text: 'Funds held until delivery confirmed' },
              { icon: TrendingUp, text: '2% fee on completed sales only' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-2 text-xs text-slate-500">
                <Icon size={12} className="text-sand-500/60" />
                {text}
              </div>
            ))}
          </div>

          {/* Seller info */}
          <Card>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Seller</h3>
            <Link href={`/user/${seller.username}`} className="flex items-center gap-3 transition-colors hover:text-sand-400">
              <div className="h-9 w-9 overflow-hidden rounded-full bg-dark-700">
                {seller.avatarUrl && <Image src={seller.avatarUrl} alt="" width={36} height={36} className="h-full w-full object-cover" />}
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-200">{seller.username}</p>
                <p className="text-xs text-slate-500">{seller.totalSales} sales · {seller.reputationScore} rep</p>
              </div>
            </Link>
          </Card>

          <p className="text-xs text-slate-600">
            Listed {formatDate(listing.createdAt)}
            {listing.expiresAt && ` · Expires ${formatDate(listing.expiresAt)}`}
          </p>
        </div>
      </div>
    </div>
  );
}
