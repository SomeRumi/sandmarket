import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(cents: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(cents / 100);
}

export function formatDate(date: string | Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  }).format(new Date(date));
}

export function formatRelativeTime(date: string | Date): string {
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return formatDate(date);
}

export function rarityColor(rarity: string): string {
  const map: Record<string, string> = {
    COMMON: 'text-slate-300',
    UNCOMMON: 'text-green-300',
    RARE: 'text-blue-300',
    EPIC: 'text-purple-300',
    LEGENDARY: 'text-orange-300',
    MYTHIC: 'text-red-300',
  };
  return map[rarity] ?? 'text-slate-300';
}

export function rarityBadgeClass(rarity: string): string {
  const map: Record<string, string> = {
    COMMON: 'badge-rarity-common',
    UNCOMMON: 'badge-rarity-uncommon',
    RARE: 'badge-rarity-rare',
    EPIC: 'badge-rarity-epic',
    LEGENDARY: 'badge-rarity-legendary',
    MYTHIC: 'badge-rarity-mythic',
  };
  return map[rarity] ?? 'badge-rarity-common';
}

export function orderStatusColor(status: string): string {
  const map: Record<string, string> = {
    COMPLETED: 'text-green-400',
    RESERVED: 'text-yellow-400',
    PENDING_PAYMENT: 'text-yellow-400',
    AWAITING_ITEM_TRANSFER: 'text-blue-400',
    TRANSFER_IN_PROGRESS: 'text-blue-400',
    DELIVERED: 'text-green-400',
    FAILED: 'text-red-400',
    REFUNDED: 'text-slate-400',
    DISPUTED: 'text-orange-400',
    MANUAL_REVIEW: 'text-orange-400',
  };
  return map[status] ?? 'text-slate-400';
}

export function truncate(str: string, maxLen: number): string {
  return str.length > maxLen ? str.slice(0, maxLen) + '…' : str;
}

export function generateIdempotencyKey(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
