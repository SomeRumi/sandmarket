'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatPrice, formatRelativeTime, orderStatusColor, cn } from '@/lib/utils';
import { Card, Skeleton, EmptyState, Button } from '@/components/ui';
import { ShoppingBag, ArrowRight } from 'lucide-react';

export default function PurchasesPage() {
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['purchases', page],
    queryFn: () => api.orders.purchases({ page, limit: 20 }),
    placeholderData: (prev) => prev,
  });

  const orders = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">My Purchases</h1>
          <p className="text-sm text-slate-500">{total} total orders</p>
        </div>
        <Link href="/market">
          <Button variant="secondary" size="sm">Browse market</Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="card-dark flex items-center gap-4 p-4">
              <Skeleton className="h-12 w-12 shrink-0 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-1/3" />
              </div>
              <Skeleton className="h-5 w-16" />
            </div>
          ))}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="No purchases yet"
          description="Browse the market and buy your first item"
          action={<Link href="/market"><Button size="sm">Browse Market</Button></Link>}
        />
      ) : (
        <div className="space-y-2">
          {orders.map((order: any) => {
            const item = order.listing?.item;
            return (
              <Link
                key={order.id}
                href={`/orders/${order.id}`}
                className="card-dark flex items-center gap-4 p-4 transition-all hover:border-dark-600"
              >
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-dark-700">
                  {item?.thumbnailUrl && (
                    <Image src={item.thumbnailUrl} alt={item.name} width={48} height={48} className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-200">{item?.name ?? 'Unknown item'}</p>
                  <div className="mt-0.5 flex items-center gap-2">
                    <span className={cn('text-xs font-medium', orderStatusColor(order.status))}>
                      {order.status.replace(/_/g, ' ')}
                    </span>
                    <span className="text-xs text-slate-600">·</span>
                    <span className="text-xs text-slate-500">{order.seller?.username}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-sm font-bold text-sand-400">{formatPrice(order.priceUsd)}</p>
                    <p className="text-xs text-slate-500">{formatRelativeTime(order.createdAt)}</p>
                  </div>
                  <ArrowRight size={14} className="text-slate-600" />
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-2">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</Button>
          <span className="text-sm text-slate-500">Page {page} of {totalPages}</span>
          <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next →</Button>
        </div>
      )}
    </div>
  );
}
