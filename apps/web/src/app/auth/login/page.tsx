'use client';

import { useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth.store';
import { api } from '@/lib/api';
import { useQueryClient } from '@tanstack/react-query';
import { ShoppingBag, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui';
import toast from 'react-hot-toast';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
const IS_DEV = process.env.NODE_ENV !== 'production';

const DEV_ACCOUNTS = ['admin', 'alice_gamer', 'bob_trader', 'carol_collector', 'dave_buyer'];

export default function LoginPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { setTokens, setUser } = useAuthStore();
  const queryClient = useQueryClient();
  const error = searchParams.get('error');
  const [devLoading, setDevLoading] = useState<string | null>(null);

  const handleDevLogin = async (username: string) => {
    setDevLoading(username);
    try {
      const res = await api.auth.devLogin(username);
      setTokens(res.data.accessToken, res.data.refreshToken);
      const userRes = await api.users.me();
      setUser(userRes.data);
      queryClient.invalidateQueries();
      router.replace('/dashboard');
      toast.success(`Signed in as ${username}`);
    } catch (e: any) {
      toast.error(e.response?.data?.message ?? 'Dev login failed');
    } finally {
      setDevLoading(null);
    }
  };

  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-6">
        {/* Logo */}
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sand-400 to-sand-600">
            <ShoppingBag size={24} className="text-dark-950" />
          </div>
          <h1 className="text-2xl font-bold text-slate-100">Sign in to SandMarket</h1>
          <p className="mt-1 text-sm text-slate-500">The S&box secondary market</p>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-red-700/40 bg-red-900/20 px-4 py-3 text-sm text-red-300">
            <AlertTriangle size={14} />
            {error === 'missing_tokens' ? 'Authentication failed. Please try again.' : 'Sign-in error. Please try again.'}
          </div>
        )}

        {/* Steam login */}
        <a href={`${API_URL}/api/v1/auth/steam`} className="flex w-full items-center justify-center gap-3 rounded-xl border border-[#1b2838] bg-[#1b2838] px-6 py-3.5 text-sm font-semibold text-white transition-all hover:bg-[#2a475e] hover:border-[#2a475e]">
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
            <path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.187.008l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.91c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0z"/>
          </svg>
          Sign in with Steam
        </a>

        <p className="text-center text-xs text-slate-600">
          By signing in you agree to our{' '}
          <a href="/terms" className="text-slate-500 underline hover:text-slate-300">Terms of Service</a>
          {' '}and{' '}
          <a href="/privacy" className="text-slate-500 underline hover:text-slate-300">Privacy Policy</a>
        </p>

        {/* Dev login panel */}
        {IS_DEV && (
          <div className="rounded-xl border border-dashed border-dark-600 bg-dark-900/50 p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">⚡ Dev Quick Login</p>
            <div className="grid grid-cols-2 gap-2">
              {DEV_ACCOUNTS.map((u) => (
                <button key={u} onClick={() => handleDevLogin(u)} disabled={!!devLoading}
                  className="flex items-center justify-center gap-1 rounded-lg border border-dark-600 bg-dark-800 px-3 py-2 text-xs text-slate-400 transition-colors hover:bg-dark-700 hover:text-slate-200 disabled:opacity-50">
                  {devLoading === u ? (
                    <svg className="h-3 w-3 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                  ) : null}
                  {u}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
