'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatPrice, formatRelativeTime, rarityBadgeClass, cn } from '@/lib/utils';
import { Badge, Skeleton, StatCard } from '@/components/ui';
import { TrendingUp, ShoppingBag, Shield, Zap, ArrowRight, Clock, DollarSign } from 'lucide-react';

function ListingCard({ listing }: { listing: any }) {
  return (
    <Link href={`/listings/${listing.id}`} className="group card-dark overflow-hidden transition-all hover:border-sand-600/40 hover:card-glow">
      <div className="relative aspect-square overflow-hidden bg-dark-800">
        <Image
          src={listing.item.imageUrl || '/placeholder-item.png'}
          alt={listing.item.name}
          fill
          className="object-cover transition-transform duration-300 group-hover:scale-105"
          sizes="(max-width: 768px) 50vw, 25vw"
        />
        <div className="absolute left-2 top-2">
          <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold', rarityBadgeClass(listing.item.rarity))}>
            {listing.item.rarity}
          </span>
        </div>
      </div>
      <div className="p-3">
        <p className="truncate text-sm font-semibold text-slate-200 group-hover:text-sand-400 transition-colors">{listing.item.name}</p>
        {listing.item.collection && (
          <p className="truncate text-xs text-slate-500">{listing.item.collection.name}</p>
        )}
        <div className="mt-2 flex items-center justify-between">
          <span className="text-base font-bold text-sand-400">{formatPrice(listing.priceUsd)}</span>
          <div className="flex items-center gap-1">
            <div className="h-4 w-4 overflow-hidden rounded-full bg-dark-600">
              {listing.seller.avatarUrl && (
                <Image src={listing.seller.avatarUrl} alt="" width={16} height={16} />
              )}
            </div>
            <span className="text-xs text-slate-500">{listing.seller.username}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

function ListingCardSkeleton() {
  return (
    <div className="card-dark overflow-hidden">
      <Skeleton className="aspect-square w-full rounded-none" />
      <div className="space-y-2 p-3">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="h-5 w-1/3" />
      </div>
    </div>
  );
}

function MarketStatsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="card-dark p-4 space-y-2">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-7 w-24" />
          <Skeleton className="h-3 w-16" />
        </div>
      ))}
    </div>
  );
}

export default function HomePage() {
  const { data: featuredData, isLoading: featuredLoading } = useQuery({
    queryKey: ['listings', 'featured'],
    queryFn: () => api.listings.featured(),
  });

  const { data: statsData, isLoading: statsLoading } = useQuery({
    queryKey: ['analytics', 'marketplace'],
    queryFn: () => api.analytics.marketplace(),
    refetchInterval: 60000,
  });

  const { data: soldData } = useQuery({
    queryKey: ['listings', 'recently-sold'],
    queryFn: () => api.listings.recentlySold(),
  });

  const featured = featuredData?.data ?? [];
  const stats = statsData?.data;
  const recentlySold = soldData?.data ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">

      {/* Hero */}
      <section className="relative mb-12 overflow-hidden rounded-2xl border border-dark-700 bg-gradient-to-br from-dark-800 via-dark-850 to-dark-900 p-8 sm:p-12">
        <div className="relative z-10 max-w-2xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-sand-600/30 bg-sand-500/10 px-3 py-1 text-xs font-medium text-sand-400">
            <Zap size={12} />
            Secondary market for S&box cosmetics
          </div>
          <h1 className="text-4xl font-bold leading-tight text-slate-100 sm:text-5xl">
            Trade S&box Skins<br />
            <span className="text-gradient">for Real Money</span>
          </h1>
          <p className="mt-4 text-lg text-slate-400">
            Buy and sell S&box cosmetics peer-to-peer. Real cash deposits, instant payouts, 2% platform fee.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/market" className="inline-flex items-center gap-2 rounded-lg bg-sand-500 px-5 py-2.5 text-sm font-semibold text-dark-950 transition-colors hover:bg-sand-400">
              Browse Market <ArrowRight size={14} />
            </Link>
            <Link href="/sell" className="inline-flex items-center gap-2 rounded-lg border border-dark-600 bg-dark-800 px-5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-dark-700">
              <TrendingUp size={14} /> Sell Items
            </Link>
          </div>
        </div>
        {/* Decorative glow */}
        <div className="absolute -right-20 -top-20 h-80 w-80 rounded-full bg-sand-500/5 blur-3xl" />
        <div className="absolute -bottom-10 right-20 h-60 w-60 rounded-full bg-purple-500/5 blur-3xl" />
      </section>

      {/* Market stats */}
      <section className="mb-10">
        <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-500">Live Market Stats</h2>
        {statsLoading ? (
          <MarketStatsSkeleton />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Active Listings" value={stats?.activeListings?.toLocaleString() ?? '—'} />
            <StatCard label="24h Volume" value={stats ? formatPrice(stats.gmv24h) : '—'} trend="up" sub={`↑ from yesterday`} />
            <StatCard label="7d Volume" value={stats ? formatPrice(stats.gmv7d) : '—'} />
            <StatCard label="Total Users" value={stats?.totalUsers?.toLocaleString() ?? '—'} />
          </div>
        )}
      </section>

      {/* Trust indicators */}
      <section className="mb-10 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { icon: Shield, title: 'Secure Escrow', desc: 'Funds held safely until item delivery is confirmed' },
          { icon: DollarSign, title: 'Real Cash Out', desc: 'Withdraw proceeds directly to your bank account' },
          { icon: Zap, title: '2% Platform Fee', desc: 'Competitive low fee on every completed sale' },
        ].map(({ icon: Icon, title, desc }) => (
          <div key={title} className="flex items-start gap-3 rounded-xl border border-dark-700 bg-dark-900/50 p-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sand-500/10">
              <Icon size={18} className="text-sand-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-200">{title}</p>
              <p className="mt-0.5 text-xs text-slate-500">{desc}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Featured listings */}
      <section className="mb-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold text-slate-200">Featured Listings</h2>
          <Link href="/market" className="flex items-center gap-1 text-sm text-sand-400 hover:text-sand-300">
            View all <ArrowRight size={14} />
          </Link>
        </div>
        {featuredLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, i) => <ListingCardSkeleton key={i} />)}
          </div>
        ) : featured.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-dark-600 py-16 text-center">
            <ShoppingBag size={32} className="mb-3 text-slate-600" />
            <p className="text-slate-400">No listings yet</p>
            <p className="text-sm text-slate-600">Be the first to list an item</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {featured.map((listing: any) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        )}
      </section>

      {/* Recently sold */}
      {recentlySold.length > 0 && (
        <section>
          <h2 className="mb-4 font-semibold text-slate-200">Recently Sold</h2>
          <div className="overflow-hidden rounded-xl border border-dark-700">
            <div className="divide-y divide-dark-700">
              {recentlySold.slice(0, 8).map((sale: any) => (
                <div key={sale.id} className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-dark-800/50">
                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-dark-700">
                    {sale.item.thumbnailUrl && (
                      <Image src={sale.item.thumbnailUrl} alt={sale.item.name} width={40} height={40} className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-200">{sale.item.name}</p>
                    <p className="text-xs text-slate-500">
                      {sale.order?.seller?.username} → buyer
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-sand-400">{formatPrice(sale.price)}</p>
                    <p className="flex items-center gap-1 text-xs text-slate-500">
                      <Clock size={10} />
                      {formatRelativeTime(sale.soldAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
