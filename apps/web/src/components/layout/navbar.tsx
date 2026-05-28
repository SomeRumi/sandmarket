'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { formatPrice } from '@/lib/utils';
import { cn } from '@/lib/utils';
import {
  ShoppingBag, Bell, Wallet, LogOut, User, Settings,
  LayoutDashboard, Shield, ChevronDown, Menu, X, TrendingUp,
} from 'lucide-react';
import { useState } from 'react';
import Image from 'next/image';

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, user, logout } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const { data: walletData } = useQuery({
    queryKey: ['wallet'],
    queryFn: () => api.wallet.get(),
    enabled: isAuthenticated,
    refetchInterval: 30000,
  });

  const { data: notifData } = useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: () => api.notifications.unreadCount(),
    enabled: isAuthenticated,
    refetchInterval: 30000,
  });

  const unreadCount = notifData?.data?.count ?? 0;
  const balance = walletData?.data?.availableBalance ?? 0;

  const navLinks = [
    { href: '/market', label: 'Market' },
    { href: '/collections', label: 'Collections' },
    { href: '/trending', label: 'Trending' },
  ];

  const handleLogout = () => {
    api.auth.logout().catch(() => {});
    logout();
    router.push('/');
    setUserMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-dark-700 bg-dark-950/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 font-bold">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sand-400 to-sand-600">
            <ShoppingBag size={16} className="text-dark-950" />
          </div>
          <span className="text-gradient text-lg">SandMarket</span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 md:flex">
          {navLinks.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                pathname.startsWith(l.href)
                  ? 'bg-dark-700 text-sand-400'
                  : 'text-slate-400 hover:bg-dark-800 hover:text-slate-200',
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        {/* Right side */}
        <div className="flex items-center gap-2">
          {isAuthenticated ? (
            <>
              {/* Balance */}
              <Link
                href="/wallet"
                className="hidden items-center gap-1.5 rounded-lg border border-dark-700 bg-dark-800 px-3 py-1.5 text-sm font-medium text-sand-400 transition-colors hover:border-sand-600/50 sm:flex"
              >
                <Wallet size={14} />
                {formatPrice(balance)}
              </Link>

              {/* Notifications */}
              <Link href="/notifications" className="relative rounded-lg p-2 text-slate-400 transition-colors hover:bg-dark-800 hover:text-slate-200">
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-sand-500 text-[10px] font-bold text-dark-950">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>

              {/* User menu */}
              <div className="relative">
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 rounded-lg p-1.5 transition-colors hover:bg-dark-800"
                >
                  <div className="h-7 w-7 overflow-hidden rounded-full bg-dark-600">
                    {user?.avatarUrl ? (
                      <Image src={user.avatarUrl} alt="" width={28} height={28} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs text-slate-400">
                        {user?.username?.[0]?.toUpperCase() ?? 'U'}
                      </div>
                    )}
                  </div>
                  <ChevronDown size={14} className="text-slate-500" />
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 top-full mt-1 w-52 overflow-hidden rounded-xl border border-dark-700 bg-dark-900 shadow-xl shadow-black/40">
                    <div className="border-b border-dark-700 px-3 py-2">
                      <p className="text-sm font-medium text-slate-200">{user?.username}</p>
                      <p className="text-xs text-slate-500">{formatPrice(balance)} available</p>
                    </div>
                    {[
                      { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
                      { href: '/wallet', icon: Wallet, label: 'Wallet' },
                      { href: '/sell', icon: TrendingUp, label: 'Sell Items' },
                      { href: '/settings', icon: Settings, label: 'Settings' },
                      ...(user?.role === 'ADMIN' ? [{ href: '/admin', icon: Shield, label: 'Admin Panel' }] : []),
                    ].map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="flex items-center gap-2 px-3 py-2 text-sm text-slate-300 transition-colors hover:bg-dark-800 hover:text-slate-100"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <item.icon size={14} className="text-slate-500" />
                        {item.label}
                      </Link>
                    ))}
                    <div className="border-t border-dark-700">
                      <button
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-400 transition-colors hover:bg-dark-800"
                      >
                        <LogOut size={14} />
                        Sign out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <Link
              href="/auth/login"
              className="rounded-lg bg-sand-500 px-4 py-2 text-sm font-semibold text-dark-950 transition-colors hover:bg-sand-400"
            >
              Sign in with Steam
            </Link>
          )}

          {/* Mobile menu toggle */}
          <button
            className="rounded-lg p-2 text-slate-400 hover:bg-dark-800 md:hidden"
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile nav */}
      {mobileOpen && (
        <div className="border-t border-dark-700 bg-dark-950 px-4 pb-4 md:hidden">
          {navLinks.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="block py-2 text-sm text-slate-400 hover:text-slate-200"
              onClick={() => setMobileOpen(false)}
            >
              {l.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}
