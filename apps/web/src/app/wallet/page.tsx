'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatPrice, formatRelativeTime, cn } from '@/lib/utils';
import { Card, Skeleton, EmptyState, Button } from '@/components/ui';
import { ArrowDownRight, ArrowUpRight, Wallet, Info } from 'lucide-react';

const TYPE_COLORS: Record<string, string> = {
  DEPOSIT: 'text-green-400', SALE_PROCEEDS: 'text-green-400', BONUS: 'text-green-400',
  PURCHASE: 'text-red-400', WITHDRAWAL: 'text-red-400', PLATFORM_FEE: 'text-red-400',
  REFUND: 'text-blue-400', RESERVE_RELEASE: 'text-blue-400',
  RESERVE_HOLD: 'text-yellow-400', ADJUSTMENT: 'text-slate-400', CHARGEBACK: 'text-orange-400',
};

export default function WalletPage() {
  const [page, setPage] = useState(1);

  const { data: walletData, isLoading: wLoading } = useQuery({ queryKey: ['wallet'], queryFn: () => api.wallet.get() });
  const { data: txData, isLoading: txLoading } = useQuery({ queryKey: ['transactions', page], queryFn: () => api.wallet.transactions({ page, limit: 20 }) });
  const { data: statsData } = useQuery({ queryKey: ['wallet', 'stats'], queryFn: () => api.wallet.stats() });

  const wallet = walletData?.data;
  const transactions = txData?.data ?? [];
  const txTotal = txData?.total ?? 0;
  const totalPages = txData?.totalPages ?? 1;
  const stats = statsData?.data;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-2xl font-bold text-slate-100">Wallet</h1>

      {/* Balance cards */}
      {wLoading ? (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="card-dark p-4 space-y-2"><Skeleton className="h-3 w-16" /><Skeleton className="h-7 w-20" /></div>)}
        </div>
      ) : (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Available', value: formatPrice(wallet?.availableBalance ?? 0), highlight: true },
            { label: 'Pending', value: formatPrice(wallet?.pendingBalance ?? 0) },
            { label: 'Held', value: formatPrice(wallet?.heldBalance ?? 0) },
            { label: 'Total Deposited', value: formatPrice(wallet?.totalDeposited ?? 0) },
          ].map(({ label, value, highlight }) => (
            <div key={label} className="card-dark p-4">
              <p className="text-xs text-slate-500">{label}</p>
              <p className={cn('mt-1 text-xl font-bold', highlight ? 'text-sand-400' : 'text-slate-200')}>{value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Actions */}
      <div className="mb-8 flex gap-3">
        <Link href="/wallet/deposit" className="flex-1">
          <Button className="w-full" size="lg">
            <ArrowDownRight size={16} /> Deposit Funds
          </Button>
        </Link>
        <Link href="/wallet/withdraw" className="flex-1">
          <Button variant="secondary" className="w-full" size="lg">
            <ArrowUpRight size={16} /> Withdraw
          </Button>
        </Link>
      </div>

      {/* Stats */}
      {stats && (
        <div className="mb-6 grid grid-cols-3 gap-3">
          <Card><p className="text-xs text-slate-500">Total Bought</p><p className="mt-1 font-bold text-slate-200">{formatPrice(stats.totalBought)}</p></Card>
          <Card><p className="text-xs text-slate-500">Total Earned</p><p className="mt-1 font-bold text-slate-200">{formatPrice(stats.totalSold)}</p></Card>
          <Card><p className="text-xs text-slate-500">Fees Paid</p><p className="mt-1 font-bold text-slate-200">{formatPrice(stats.totalFees)}</p></Card>
        </div>
      )}

      {/* Transaction history */}
      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold text-slate-200">Transaction History</h2>
          <span className="text-xs text-slate-500">{txTotal} total</span>
        </div>

        {txLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3"><Skeleton className="h-9 w-9 rounded-lg" /><Skeleton className="h-4 flex-1" /><Skeleton className="h-4 w-16" /></div>
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <EmptyState icon={Wallet} title="No transactions yet" description="Deposit funds to get started" />
        ) : (
          <div className="divide-y divide-dark-700">
            {transactions.map((tx: any) => (
              <div key={tx.id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                  tx.amount > 0 ? 'bg-green-900/30' : 'bg-red-900/30',
                )}>
                  {tx.amount > 0 ? <ArrowDownRight size={16} className="text-green-400" /> : <ArrowUpRight size={16} className="text-red-400" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium capitalize text-slate-200">
                    {tx.type.replace(/_/g, ' ').toLowerCase()}
                  </p>
                  <p className="text-xs text-slate-500">{tx.description}</p>
                </div>
                <div className="text-right">
                  <p className={cn('text-sm font-bold', TYPE_COLORS[tx.type] ?? 'text-slate-300')}>
                    {tx.amount > 0 ? '+' : ''}{formatPrice(Math.abs(tx.amount))}
                  </p>
                  <p className="text-xs text-slate-600">{formatRelativeTime(tx.createdAt)}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-center gap-2">
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</Button>
            <span className="text-xs text-slate-500">Page {page} of {totalPages}</span>
            <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next →</Button>
          </div>
        )}
      </Card>
    </div>
  );
}
