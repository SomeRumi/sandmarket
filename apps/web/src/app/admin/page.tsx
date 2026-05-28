'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatPrice, formatRelativeTime, cn } from '@/lib/utils';
import { Card, StatCard, Button, Badge, Skeleton } from '@/components/ui';
import { apiClient } from '@/lib/api';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { useState } from 'react';

function AdminApiCall<T>(path: string, params?: any) {
  return apiClient.get(`/api/v1/admin${path}`, { params }).then((r) => r.data);
}

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'withdrawals' | 'deposits' | 'disputes' | 'flags'>('overview');
  const qc = useQueryClient();

  const { data: statsData } = useQuery({ queryKey: ['admin', 'stats'], queryFn: () => AdminApiCall('/stats'), refetchInterval: 30000 });
  const { data: usersData } = useQuery({ queryKey: ['admin', 'users'], queryFn: () => AdminApiCall('/users', { limit: 20 }), enabled: activeTab === 'users' });
  const { data: withdrawalsData } = useQuery({ queryKey: ['admin', 'withdrawals'], queryFn: () => AdminApiCall('/withdrawals', { status: 'UNDER_REVIEW', limit: 20 }), enabled: activeTab === 'withdrawals' });
  const { data: depositsData } = useQuery({ queryKey: ['admin', 'deposits'], queryFn: () => AdminApiCall('/deposits', { limit: 20 }), enabled: activeTab === 'deposits' });
  const { data: disputesData } = useQuery({ queryKey: ['admin', 'disputes'], queryFn: () => AdminApiCall('/disputes', { status: 'OPEN', limit: 20 }), enabled: activeTab === 'disputes' });
  const { data: flagsData } = useQuery({ queryKey: ['admin', 'flags'], queryFn: () => AdminApiCall('/feature-flags'), enabled: activeTab === 'flags' });

  const approveMutation = useMutation({
    mutationFn: (id: string) => apiClient.post(`/api/v1/admin/withdrawals/${id}/approve`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'withdrawals'] }); toast.success('Withdrawal approved'); },
    onError: () => toast.error('Failed to approve'),
  });
  const rejectMutation = useMutation({
    mutationFn: (id: string) => apiClient.post(`/api/v1/admin/withdrawals/${id}/reject`, { reason: 'Manual rejection' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'withdrawals'] }); toast.success('Withdrawal rejected'); },
  });
  const toggleFlagMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: boolean }) => apiClient.put(`/api/v1/admin/feature-flags/${key}`, { value }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'flags'] }); toast.success('Flag updated'); },
  });

  const stats = statsData?.data;
  const reviewQueue = stats?.reviewQueue;

  const TABS = [
    { id: 'overview', label: 'Overview' },
    { id: 'users', label: 'Users' },
    { id: 'withdrawals', label: 'Withdrawals' },
    { id: 'deposits', label: 'Deposits' },
    { id: 'disputes', label: 'Disputes' },
    { id: 'flags', label: 'Feature Flags' },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Admin Panel</h1>
          <p className="text-sm text-slate-500">Platform operations dashboard</p>
        </div>
        {reviewQueue && (reviewQueue.withdrawals?.length > 0 || reviewQueue.deposits?.length > 0) && (
          <div className="flex items-center gap-2 rounded-lg border border-yellow-700/40 bg-yellow-900/20 px-3 py-2 text-sm text-yellow-300">
            ⚠ {(reviewQueue.withdrawals?.length ?? 0) + (reviewQueue.deposits?.length ?? 0)} items need review
          </div>
        )}
      </div>

      {/* Tab bar */}
      <div className="mb-6 flex gap-1 overflow-x-auto rounded-xl border border-dark-700 bg-dark-900 p-1">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setActiveTab(t.id as any)}
            className={cn('whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition-colors',
              activeTab === t.id ? 'bg-dark-700 text-sand-400' : 'text-slate-500 hover:text-slate-300')}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Overview */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Total Users" value={stats?.stats?.totalUsers?.toLocaleString() ?? '—'} />
            <StatCard label="Active Listings" value={stats?.stats?.activeListings?.toLocaleString() ?? '—'} />
            <StatCard label="24h GMV" value={stats?.stats?.gmv24h ? formatPrice(stats.stats.gmv24h) : '—'} trend="up" />
            <StatCard label="24h Fees" value={stats?.stats?.feeRevenue24h ? formatPrice(stats.stats.feeRevenue24h) : '—'} />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Pending Deposits" value={stats?.stats?.pendingDeposits?.toString() ?? '0'} />
            <StatCard label="Pending Withdrawals" value={stats?.stats?.pendingWithdrawals?.toString() ?? '0'} />
            <StatCard label="Open Disputes" value={stats?.stats?.openDisputes?.toString() ?? '0'} />
            <StatCard label="7d GMV" value={stats?.stats?.gmv7d ? formatPrice(stats.stats.gmv7d) : '—'} />
          </div>

          {/* Feature flags quick view */}
          {stats?.flags && (
            <Card>
              <h2 className="mb-3 text-sm font-semibold text-slate-300">Platform Status</h2>
              <div className="flex flex-wrap gap-2">
                {Object.entries(stats.flags as Record<string, any>).map(([key, flag]: [string, any]) => (
                  <span key={key} className={cn('rounded-full px-2.5 py-1 text-xs font-medium border',
                    flag.value ? 'bg-green-900/30 text-green-300 border-green-700/30' : 'bg-red-900/30 text-red-300 border-red-700/30')}>
                    {flag.key.replace(/_/g, ' ')}: {flag.value ? 'ON' : 'OFF'}
                  </span>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Users */}
      {activeTab === 'users' && (
        <Card>
          <h2 className="mb-4 font-semibold text-slate-200">Users</h2>
          <div className="divide-y divide-dark-700">
            {(usersData?.data ?? []).map((u: any) => (
              <div key={u.id} className="flex items-center gap-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-200">{u.username}</p>
                  <p className="text-xs text-slate-500">{u.role} · {u.status}</p>
                </div>
                <p className="text-sm text-sand-400">{formatPrice(u.wallet?.availableBalance ?? 0)}</p>
                <Link href={`/admin/users/${u.id}`} className="text-xs text-sand-400 hover:text-sand-300">View →</Link>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Withdrawals */}
      {activeTab === 'withdrawals' && (
        <Card>
          <h2 className="mb-4 font-semibold text-slate-200">Pending Withdrawals</h2>
          {(withdrawalsData?.data ?? []).length === 0 ? (
            <p className="text-sm text-slate-500">No pending withdrawals</p>
          ) : (
            <div className="divide-y divide-dark-700">
              {(withdrawalsData?.data ?? []).map((w: any) => (
                <div key={w.id} className="flex items-center gap-4 py-3">
                  <div className="flex-1">
                    <p className="text-sm font-medium text-slate-200">{w.user?.username}</p>
                    <p className="text-xs text-slate-500">{formatRelativeTime(w.createdAt)} · {w.payoutMethod}</p>
                  </div>
                  <p className="font-bold text-sand-400">{formatPrice(w.amount)}</p>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => approveMutation.mutate(w.id)} loading={approveMutation.isPending}>Approve</Button>
                    <Button size="sm" variant="danger" onClick={() => rejectMutation.mutate(w.id)} loading={rejectMutation.isPending}>Reject</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Deposits */}
      {activeTab === 'deposits' && (
        <Card>
          <h2 className="mb-4 font-semibold text-slate-200">Recent Deposits</h2>
          <div className="divide-y divide-dark-700">
            {(depositsData?.data ?? []).map((d: any) => (
              <div key={d.id} className="flex items-center gap-4 py-3">
                <div className="flex-1">
                  <p className="text-sm font-medium text-slate-200">{d.user?.username}</p>
                  <p className="text-xs text-slate-500">{formatRelativeTime(d.createdAt)} · {d.provider}</p>
                </div>
                <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium border',
                  d.status === 'COMPLETED' ? 'bg-green-900/30 text-green-300 border-green-700/30' :
                  d.status === 'FAILED' ? 'bg-red-900/30 text-red-300 border-red-700/30' : 'bg-yellow-900/30 text-yellow-300 border-yellow-700/30')}>
                  {d.status}
                </span>
                <p className="font-bold text-sand-400">{formatPrice(d.amount)}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Disputes */}
      {activeTab === 'disputes' && (
        <Card>
          <h2 className="mb-4 font-semibold text-slate-200">Open Disputes</h2>
          {(disputesData?.data ?? []).length === 0 ? (
            <p className="text-sm text-slate-500">No open disputes 🎉</p>
          ) : (
            <div className="divide-y divide-dark-700">
              {(disputesData?.data ?? []).map((d: any) => (
                <div key={d.id} className="py-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-slate-200">{d.openedBy?.username}</p>
                    <span className="text-xs text-slate-500">{formatRelativeTime(d.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{d.reason}</p>
                  <p className="text-xs text-slate-600">Order: {d.orderId}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Feature flags */}
      {activeTab === 'flags' && (
        <Card>
          <h2 className="mb-4 font-semibold text-slate-200">Feature Flags</h2>
          <div className="divide-y divide-dark-700">
            {(flagsData ?? []).map((f: any) => (
              <div key={f.key} className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-medium text-slate-200">{f.key.replace(/_/g, ' ')}</p>
                  {f.description && <p className="text-xs text-slate-500">{f.description}</p>}
                </div>
                <button
                  onClick={() => toggleFlagMutation.mutate({ key: f.key, value: !f.value })}
                  className={cn('relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none',
                    f.value ? 'bg-sand-500' : 'bg-dark-600')}>
                  <span className={cn('inline-block h-4 w-4 transform rounded-full bg-white transition-transform',
                    f.value ? 'translate-x-6' : 'translate-x-1')} />
                </button>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
