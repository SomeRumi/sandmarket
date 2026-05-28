'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuthStore } from '@/store/auth.store';
import { api } from '@/lib/api';
import { useQueryClient } from '@tanstack/react-query';

export default function AuthCallbackPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { setTokens, setUser } = useAuthStore();
  const queryClient = useQueryClient();

  useEffect(() => {
    const accessToken = searchParams.get('accessToken');
    const refreshToken = searchParams.get('refreshToken');

    if (!accessToken || !refreshToken) {
      router.replace('/auth/login?error=missing_tokens');
      return;
    }

    setTokens(accessToken, refreshToken);

    // Fetch user data and store it
    api.users.me()
      .then((res) => {
        setUser(res.data);
        queryClient.invalidateQueries();
        router.replace('/dashboard');
      })
      .catch(() => {
        router.replace('/auth/login?error=profile_fetch_failed');
      });
  }, []);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <svg className="h-10 w-10 animate-spin text-sand-400" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
        <p className="text-slate-400">Completing sign-in…</p>
      </div>
    </div>
  );
}
