'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Skeleton, EmptyState } from '@/components/ui';
import { Package } from 'lucide-react';

export default function CollectionsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['collections'],
    queryFn: () => api.items.collections(),
  });

  const collections = data?.data ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-100">Collections</h1>
        <p className="mt-1 text-slate-500">Browse S&box cosmetics by collection</p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card-dark overflow-hidden">
              <Skeleton className="h-40 w-full rounded-none" />
              <div className="space-y-2 p-4">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-4 w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : collections.length === 0 ? (
        <EmptyState icon={Package} title="No collections yet" description="Collections will appear here when items are added." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((col: any) => (
            <Link
              key={col.id}
              href={`/market?collectionId=${col.id}`}
              className="group card-dark overflow-hidden transition-all hover:border-sand-600/40 hover:card-glow"
            >
              <div className="relative h-40 overflow-hidden bg-dark-800">
                {col.imageUrl ? (
                  <Image
                    src={col.imageUrl}
                    alt={col.name}
                    fill
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                    sizes="(max-width:640px) 100vw, (max-width:1024px) 50vw, 33vw"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <Package size={40} className="text-dark-600" />
                  </div>
                )}
                {col.featured && (
                  <span className="absolute right-2 top-2 rounded-full bg-sand-500/90 px-2 py-0.5 text-xs font-semibold text-dark-950">
                    Featured
                  </span>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-dark-950/80 to-transparent" />
                <div className="absolute bottom-3 left-3">
                  <h2 className="text-lg font-bold text-slate-100">{col.name}</h2>
                </div>
              </div>
              {col.description && (
                <div className="px-4 py-3">
                  <p className="text-sm text-slate-500 line-clamp-2">{col.description}</p>
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
