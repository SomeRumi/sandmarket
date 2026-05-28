'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatRelativeTime, cn } from '@/lib/utils';
import { Card, Skeleton, EmptyState, Button } from '@/components/ui';
import { Bell, Check } from 'lucide-react';
import toast from 'react-hot-toast';

const TYPE_ICONS: Record<string, string> = {
  DEPOSIT_COMPLETED: '💰', LISTING_SOLD: '🎉', PURCHASE_COMPLETED: '✅',
  LISTING_CANCELLED: '❌', WITHDRAWAL_APPROVED: '💸', WITHDRAWAL_REJECTED: '⚠️',
  MANUAL_REVIEW_TRIGGERED: '🔍', DISPUTE_UPDATED: '⚖️',
  TRADE_COMPLETED: '🤝', TRADE_FAILED: '💔', SYSTEM_ANNOUNCEMENT: '📢',
};

export default function NotificationsPage() {
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.notifications.list({ limit: 50 }),
  });

  const markAllMutation = useMutation({
    mutationFn: () => api.notifications.markAllRead(),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['notifications'] }); toast.success('All marked as read'); },
  });

  const markOneMutation = useMutation({
    mutationFn: (id: string) => api.notifications.markRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const notifications = data?.data ?? [];
  const unread = notifications.filter((n: any) => !n.read).length;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Notifications</h1>
          {unread > 0 && <p className="text-sm text-slate-500">{unread} unread</p>}
        </div>
        {unread > 0 && (
          <Button variant="secondary" size="sm" onClick={() => markAllMutation.mutate()} loading={markAllMutation.isPending}>
            <Check size={14} /> Mark all read
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="card-dark flex items-start gap-3 p-4">
              <Skeleton className="h-8 w-8 rounded-full shrink-0" />
              <div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-full" /></div>
            </div>
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications" description="You're all caught up!" />
      ) : (
        <div className="space-y-2">
          {notifications.map((n: any) => (
            <div
              key={n.id}
              onClick={() => !n.read && markOneMutation.mutate(n.id)}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors',
                n.read
                  ? 'border-dark-700 bg-dark-900/40 opacity-70'
                  : 'border-dark-600 bg-dark-900 hover:border-dark-500',
              )}>
              <span className="text-xl shrink-0">{TYPE_ICONS[n.type] ?? '🔔'}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className={cn('text-sm font-medium', n.read ? 'text-slate-400' : 'text-slate-200')}>{n.title}</p>
                  {!n.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-sand-400" />}
                </div>
                <p className="mt-0.5 text-xs text-slate-500">{n.body}</p>
                <p className="mt-1 text-xs text-slate-600">{formatRelativeTime(n.createdAt)}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
