'use client';

import { useParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatPrice, formatDate, rarityBadgeClass, cn } from '@/lib/utils';
import { Card, Badge, Skeleton, EmptyState } from '@/components/ui';
import { ShoppingBag, Star, Calendar } from 'lucide-react';

export default function UserProfilePage() {
  const { username } = useParams<{ username: string }>();

  const { data, isLoading } = useQuery({
    queryKey: ['user', username],
    queryFn: () => api.users.profile(username),
  });

  const user = data?.data;

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex items-center gap-4">
          <Skeleton className="h-20 w-20 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="card-dark p-4 space-y-2">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-6 w-12" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 text-center">
        <EmptyState icon={ShoppingBag} title="User not found" />
      </div>
    );
  }

  const listings = user.listings ?? [];

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      {/* Profile header */}
      <div className="mb-8 flex items-start gap-5">
        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-dark-600 bg-dark-700">
          {user.avatarUrl ? (
            <Image src={user.avatarUrl} alt={user.username} width={80} height={80} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-slate-500">
              {user.username[0].toUpperCase()}
            </div>
          )}
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-100">{user.profile?.displayName || user.username}</h1>
            {user.status !== 'ACTIVE' && (
              <span className="rounded-full bg-red-900/40 px-2 py-0.5 text-xs font-medium text-red-300 border border-red-700/40">
                {user.status}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500">@{user.username}</p>
          {user.profile?.bio && (
            <p className="mt-2 text-sm text-slate-400">{user.profile.bio}</p>
          )}
          <div className="mt-2 flex items-center gap-3 text-xs text-slate-600">
            <span className="flex items-center gap-1">
              <Calendar size={11} />
              Joined {formatDate(user.createdAt)}
            </span>
            {user.profile?.twitterHandle && (
              <a href={`https://twitter.com/${user.profile.twitterHandle.replace('@', '')}`} target="_blank" rel="noopener noreferrer"
                className="text-sky-500 hover:text-sky-400">
                {user.profile.twitterHandle}
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Total Sales', value: user.totalSales ?? 0 },
          { label: 'Reputation', value: user.reputationScore ?? 0 },
          { label: 'Total Purchases', value: user.totalPurchases ?? 0 },
          { label: 'Member Status', value: user.role === 'ADMIN' ? 'Admin' : 'Member' },
        ].map(({ label, value }) => (
          <div key={label} className="card-dark p-4">
            <p className="text-xs text-slate-500">{label}</p>
            <p className="mt-1 text-xl font-bold text-slate-100">{value}</p>
          </div>
        ))}
      </div>

      {/* Active listings */}
      <section>
        <h2 className="mb-4 font-semibold text-slate-200">Active Listings</h2>
        {listings.length === 0 ? (
          <EmptyState icon={ShoppingBag} title="No active listings" description="This user has no items listed right now" />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {listings.map((listing: any) => (
              <Link
                key={listing.id}
                href={`/listings/${listing.id}`}
                className="group card-dark overflow-hidden transition-all hover:border-sand-600/40"
              >
                <div className="relative aspect-square overflow-hidden bg-dark-800">
                  <Image
                    src={listing.item.imageUrl || '/placeholder.png'}
                    alt={listing.item.name}
                    fill
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                    sizes="200px"
                  />
                  <span className={cn('absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-semibold', rarityBadgeClass(listing.item.rarity))}>
                    {listing.item.rarity}
                  </span>
                </div>
                <div className="p-3">
                  <p className="truncate text-sm font-semibold text-slate-200">{listing.item.name}</p>
                  <p className="mt-1 font-bold text-sand-400">{formatPrice(listing.priceUsd)}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
