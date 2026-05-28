'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatPrice, formatDate, formatRelativeTime, orderStatusColor, cn } from '@/lib/utils';
import { useAuthStore } from '@/store/auth.store';
import { Card, Skeleton, Badge, Button } from '@/components/ui';
import { CheckCircle, Clock, Truck, AlertTriangle, ArrowLeft, Package } from 'lucide-react';

const STATUS_STEPS = [
  { status: 'RESERVED', label: 'Payment secured', icon: CheckCircle },
  { status: 'AWAITING_ITEM_TRANSFER', label: 'Transfer initiated', icon: Package },
  { status: 'TRANSFER_IN_PROGRESS', label: 'Transfer in progress', icon: Truck },
  { status: 'DELIVERED', label: 'Item delivered', icon: CheckCircle },
  { status: 'COMPLETED', label: 'Completed', icon: CheckCircle },
];

const FAILED_STATUSES = ['FAILED', 'REFUNDED', 'DISPUTED'];

function StatusStepper({ currentStatus }: { currentStatus: string }) {
  if (FAILED_STATUSES.includes(currentStatus)) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-red-700/40 bg-red-900/20 p-4">
        <AlertTriangle size={20} className="text-red-400 shrink-0" />
        <div>
          <p className="font-semibold text-red-300">Order {currentStatus.toLowerCase()}</p>
          <p className="text-sm text-red-400/70">
            {currentStatus === 'REFUNDED' ? 'Your payment has been refunded to your wallet.' : 'This order encountered an issue.'}
          </p>
        </div>
      </div>
    );
  }

  const currentIdx = STATUS_STEPS.findIndex((s) => s.status === currentStatus);

  return (
    <div className="space-y-3">
      {STATUS_STEPS.map((step, idx) => {
        const done = idx < currentIdx || currentStatus === 'COMPLETED';
        const active = idx === currentIdx;
        const Icon = step.icon;
        return (
          <div key={step.status} className="flex items-center gap-3">
            <div className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-colors',
              done ? 'border-green-500 bg-green-900/40 text-green-400'
              : active ? 'border-sand-500 bg-sand-500/10 text-sand-400'
              : 'border-dark-600 bg-dark-800 text-slate-600')}>
              {done ? <CheckCircle size={14} /> : active ? <Clock size={14} /> : <span>{idx + 1}</span>}
            </div>
            <span className={cn('text-sm', done ? 'text-green-400' : active ? 'text-sand-400 font-medium' : 'text-slate-600')}>
              {step.label}
            </span>
            {active && (
              <span className="ml-1 flex items-center gap-1 text-xs text-slate-500">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-sand-400 animate-pulse" />
                In progress
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuthStore();

  const { data, isLoading } = useQuery({
    queryKey: ['order', id],
    queryFn: () => api.orders.get(id),
    refetchInterval: (data) => {
      const status = data?.data?.status;
      const done = ['COMPLETED', 'REFUNDED', 'FAILED'].includes(status);
      return done ? false : 10000; // poll every 10s while in progress
    },
  });

  const order = data?.data;
  const isBuyer = order?.buyerId === user?.id;

  if (isLoading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8 space-y-4">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8 text-center">
        <p className="text-slate-400">Order not found</p>
        <Link href="/dashboard" className="mt-3 block text-sand-400 hover:text-sand-300">← Dashboard</Link>
      </div>
    );
  }

  const item = order.listing?.item;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <Link href="/dashboard" className="mb-6 flex items-center gap-2 text-sm text-slate-400 hover:text-slate-200">
        <ArrowLeft size={14} /> Back to dashboard
      </Link>

      <div className="mb-2 flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-100">Order #{order.id.slice(-8).toUpperCase()}</h1>
        <span className={cn('text-sm font-semibold', orderStatusColor(order.status))}>
          {order.status.replace(/_/g, ' ')}
        </span>
      </div>
      <p className="mb-6 text-xs text-slate-500">{formatDate(order.createdAt)}</p>

      {/* Item summary */}
      {item && (
        <Card className="mb-4 flex items-center gap-4">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-dark-700">
            <Image src={item.thumbnailUrl || item.imageUrl || '/placeholder.png'} alt={item.name} width={64} height={64} className="h-full w-full object-cover" />
          </div>
          <div className="flex-1">
            <p className="font-semibold text-slate-200">{item.name}</p>
            <p className="text-sm text-slate-500">{isBuyer ? `Seller: ${order.seller?.username}` : `Buyer: ${order.buyer?.username}`}</p>
          </div>
          <div className="text-right">
            <p className="text-lg font-bold text-sand-400">{formatPrice(order.priceUsd)}</p>
            {!isBuyer && <p className="text-xs text-green-400">You receive {formatPrice(order.sellerProceeds)}</p>}
          </div>
        </Card>
      )}

      {/* Order progress */}
      <Card className="mb-4">
        <h2 className="mb-4 text-sm font-semibold text-slate-300">Order Progress</h2>
        <StatusStepper currentStatus={order.status} />
      </Card>

      {/* Financial breakdown */}
      <Card className="mb-4">
        <h2 className="mb-3 text-sm font-semibold text-slate-300">Transaction Details</h2>
        <div className="space-y-2 text-sm">
          {[
            { label: 'Item price', value: formatPrice(order.priceUsd) },
            { label: 'Platform fee (2%)', value: `-${formatPrice(order.platformFee)}` },
            { label: isBuyer ? 'You paid' : 'You receive', value: formatPrice(isBuyer ? order.priceUsd : order.sellerProceeds), bold: true },
          ].map(({ label, value, bold }) => (
            <div key={label} className={cn('flex justify-between', bold ? 'border-t border-dark-700 pt-2 font-semibold text-slate-100' : 'text-slate-400')}>
              <span>{label}</span><span>{value}</span>
            </div>
          ))}
        </div>
      </Card>

      {/* Trade session info */}
      {order.tradeSession && (
        <Card>
          <h2 className="mb-3 text-sm font-semibold text-slate-300">Transfer Details</h2>
          <div className="space-y-2 text-sm text-slate-400">
            <div className="flex justify-between"><span>Provider</span><span className="capitalize">{order.tradeSession.provider}</span></div>
            <div className="flex justify-between"><span>Reference</span><span className="font-mono text-xs">{order.tradeSession.providerRef ?? '—'}</span></div>
            <div className="flex justify-between"><span>Attempts</span><span>{order.tradeSession.attempts}</span></div>
            {order.tradeSession.completedAt && (
              <div className="flex justify-between"><span>Completed</span><span>{formatRelativeTime(order.tradeSession.completedAt)}</span></div>
            )}
          </div>
        </Card>
      )}

      {/* Dispute option */}
      {order.status === 'TRANSFER_IN_PROGRESS' && (
        <div className="mt-4 rounded-xl border border-dark-700 bg-dark-900/60 p-4 text-sm text-slate-500">
          Having an issue?{' '}
          <Link href={`/support?orderId=${order.id}`} className="text-sand-400 underline hover:text-sand-300">
            Open a dispute
          </Link>
        </div>
      )}
    </div>
  );
}
