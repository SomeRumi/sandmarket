'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { Card, Button, Input } from '@/components/ui';
import { User, Bell, Shield, Link2 } from 'lucide-react';
import toast from 'react-hot-toast';

type Tab = 'profile' | 'notifications' | 'security' | 'accounts';

export default function SettingsPage() {
  const [tab, setTab] = useState<Tab>('profile');
  const { user, setUser } = useAuthStore();
  const qc = useQueryClient();

  const { data } = useQuery({ queryKey: ['me'], queryFn: () => api.users.me() });
  const me = data?.data;

  const [profileForm, setProfileForm] = useState({ displayName: '', bio: '', twitterHandle: '', discordHandle: '' });
  useState(() => {
    if (me?.profile) {
      setProfileForm({
        displayName: me.profile.displayName || '',
        bio: me.profile.bio || '',
        twitterHandle: me.profile.twitterHandle || '',
        discordHandle: me.profile.discordHandle || '',
      });
    }
  });

  const profileMutation = useMutation({
    mutationFn: () => api.users.updateProfile(profileForm),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['me'] }); toast.success('Profile updated'); },
    onError: () => toast.error('Update failed'),
  });

  const TABS: { id: Tab; label: string; icon: any }[] = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'accounts', label: 'Linked Accounts', icon: Link2 },
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-2xl font-bold text-slate-100">Settings</h1>

      <div className="flex gap-6">
        {/* Sidebar */}
        <nav className="hidden w-40 shrink-0 sm:block">
          <div className="space-y-1">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => setTab(id)}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                  tab === id ? 'bg-dark-700 text-sand-400' : 'text-slate-400 hover:bg-dark-800 hover:text-slate-200'
                }`}>
                <Icon size={14} />{label}
              </button>
            ))}
          </div>
        </nav>

        {/* Mobile tab bar */}
        <div className="mb-4 flex gap-1 overflow-x-auto sm:hidden">
          {TABS.map(({ id, label }) => (
            <button key={id} onClick={() => setTab(id)}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm ${tab === id ? 'bg-dark-700 text-sand-400' : 'text-slate-500'}`}>
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 space-y-4">
          {tab === 'profile' && (
            <Card className="space-y-4">
              <h2 className="font-semibold text-slate-200">Public Profile</h2>
              <Input label="Display name" value={profileForm.displayName}
                onChange={(e) => setProfileForm({ ...profileForm, displayName: e.target.value })} />
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-slate-400">Bio</label>
                <textarea value={profileForm.bio} onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                  rows={3} placeholder="Tell the community about yourself…"
                  className="rounded-lg border border-dark-600 bg-dark-800 px-3 py-2 text-sm text-slate-200 placeholder-slate-600 outline-none focus:border-sand-500/50 resize-none" />
              </div>
              <Input label="Twitter / X handle" placeholder="@username" value={profileForm.twitterHandle}
                onChange={(e) => setProfileForm({ ...profileForm, twitterHandle: e.target.value })} />
              <Input label="Discord handle" placeholder="username#0000" value={profileForm.discordHandle}
                onChange={(e) => setProfileForm({ ...profileForm, discordHandle: e.target.value })} />
              <Button onClick={() => profileMutation.mutate()} loading={profileMutation.isPending}>Save changes</Button>
            </Card>
          )}

          {tab === 'notifications' && (
            <Card className="space-y-4">
              <h2 className="font-semibold text-slate-200">Notification Preferences</h2>
              <p className="text-sm text-slate-500">Choose what you want to be notified about.</p>
              {[
                { key: 'notifEmail', label: 'Email notifications', desc: 'Receive notifications via email' },
                { key: 'notifListingSold', label: 'Listing sold', desc: 'When one of your items sells' },
                { key: 'notifPurchaseCompleted', label: 'Purchase completed', desc: 'When a purchase you made completes' },
                { key: 'notifDepositCompleted', label: 'Deposit completed', desc: 'When a deposit is confirmed' },
                { key: 'notifWithdrawalUpdate', label: 'Withdrawal updates', desc: 'Approval/rejection notifications' },
                { key: 'notifDisputeUpdate', label: 'Dispute updates', desc: 'When a dispute status changes' },
              ].map(({ key, label, desc }) => (
                <div key={key} className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-200">{label}</p>
                    <p className="text-xs text-slate-500">{desc}</p>
                  </div>
                  <div className="h-5 w-9 rounded-full bg-sand-500/40" />
                </div>
              ))}
              <Button variant="secondary">Save preferences</Button>
            </Card>
          )}

          {tab === 'security' && (
            <Card className="space-y-4">
              <h2 className="font-semibold text-slate-200">Security</h2>
              <div className="rounded-lg border border-dark-700 bg-dark-800/60 px-4 py-3">
                <p className="text-sm font-medium text-slate-200">Two-Factor Authentication</p>
                <p className="mt-1 text-xs text-slate-500">Add an extra layer of security to your account.</p>
                <Button variant="secondary" size="sm" className="mt-3">Enable 2FA</Button>
              </div>
              <div className="rounded-lg border border-dark-700 bg-dark-800/60 px-4 py-3">
                <p className="text-sm font-medium text-slate-200">Active Sessions</p>
                <p className="mt-1 text-xs text-slate-500">Manage devices that are logged in to your account.</p>
                <Button variant="secondary" size="sm" className="mt-3">View sessions</Button>
              </div>
            </Card>
          )}

          {tab === 'accounts' && (
            <Card className="space-y-4">
              <h2 className="font-semibold text-slate-200">Linked Accounts</h2>
              {(me?.linkedAccounts ?? []).map((account: any) => (
                <div key={account.provider} className="flex items-center justify-between rounded-lg border border-dark-700 bg-dark-800/60 px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1b2838]">
                      <svg className="h-4 w-4 text-white" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.187.008l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.91c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0z"/>
                      </svg>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-200 capitalize">{account.provider}</p>
                      <p className="text-xs text-slate-500">{account.displayName}</p>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-green-400">Connected</span>
                </div>
              ))}
              {(me?.linkedAccounts ?? []).length === 0 && (
                <p className="text-sm text-slate-500">No linked accounts</p>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
