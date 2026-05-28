'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatPrice, rarityBadgeClass, cn } from '@/lib/utils';
import { Skeleton, EmptyState } from '@/components/ui';
import { TrendingUp, Flame } from 'lucide-react';

export default function TrendingPage() {
  const { data: listingsData, isLoading } = useQuery({
    queryKey: ['listings', 'trending'],
    queryFn: () => api.listings.search({ sortBy: 'popular', limit: 24 }),
  });

  const { data: soldData } = useQuery({
    queryKey: ['listings', 'recently-sold'],
    queryFn: () => api.listings.recentlySold(),
  });

  const listings = listingsData?.data ?? [];
  const recentlySold = soldData?.data ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-8 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sand-500/10">
          <Flame size={20} className="text-sand-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Trending</h1>
          <p className="text-sm text-slate-500">Most viewed listings right now</p>
        </div>
      </div>

      {/* Hot listings grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="card-dark overflow-hidden">
              <Skeleton className="aspect-square w-full rounded-none" />
              <div className="space-y-2 p-3">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-5 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : listings.length === 0 ? (
        <EmptyState icon={TrendingUp} title="No trending listings yet" description="Start listing items to see trending data." />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {listings.map((listing: any, idx: number) => (
            <Link
              key={listing.id}
              href={`/listings/${listing.id}`}
              className="group card-dark overflow-hidden transition-all hover:border-sand-600/40 hover:card-glow"
            >
              <div className="relative aspect-square overflow-hidden bg-dark-800">
                <Image
                  src={listing.item.imageUrl || '/placeholder.png'}
                  alt={listing.item.name}
                  fill
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                  sizes="(max-width:640px) 50vw, 200px"
                />
                {idx < 3 && (
                  <div className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-sand-500 text-xs font-bold text-dark-950">
                    {idx + 1}
                  </div>
                )}
                <span className={cn('absolute right-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-semibold', rarityBadgeClass(listing.item.rarity))}>
                  {listing.item.rarity}
                </span>
              </div>
              <div className="p-3">
                <p className="truncate text-sm font-semibold text-slate-200 group-hover:text-sand-300 transition-colors">{listing.item.name}</p>
                <div className="mt-1 flex items-center justify-between">
                  <span className="font-bold text-sand-400">{formatPrice(listing.priceUsd)}</span>
                  <span className="text-xs text-slate-500">{listing.viewCount} views</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Recently sold section */}
      {recentlySold.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 text-xl font-bold text-slate-100">Recently Sold</h2>
          <div className="overflow-hidden rounded-xl border border-dark-700">
            <div className="divide-y divide-dark-700">
              {recentlySold.slice(0, 10).map((sale: any) => (
                <div key={sale.id} className="flex items-center gap-4 px-4 py-3">
                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-dark-700">
                    {sale.item.thumbnailUrl && (
                      <Image src={sale.item.thumbnailUrl} alt={sale.item.name} width={40} height={40} className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-200">{sale.item.name}</p>
                    <p className="text-xs text-slate-500">{sale.order?.seller?.username}</p>
                  </div>
                  <p className="text-sm font-bold text-sand-400">{formatPrice(sale.price)}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
