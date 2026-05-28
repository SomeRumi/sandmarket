import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/store/auth.store';

export const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001',
  withCredentials: false,
  timeout: 15000,
});

// Inject auth token
apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (typeof window !== 'undefined') {
    const token = useAuthStore.getState().accessToken;
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 — attempt refresh
let isRefreshing = false;
let queue: Array<(token: string) => void> = [];

apiClient.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      if (isRefreshing) {
        return new Promise((resolve) => {
          queue.push((token) => {
            original.headers.Authorization = `Bearer ${token}`;
            resolve(apiClient(original));
          });
        });
      }
      isRefreshing = true;
      try {
        const refreshToken = useAuthStore.getState().refreshToken;
        if (!refreshToken) throw new Error('No refresh token');
        const { data } = await axios.post(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/auth/refresh`,
          { refreshToken },
        );
        const newToken = data.data.accessToken;
        useAuthStore.getState().setTokens(newToken, data.data.refreshToken);
        queue.forEach((cb) => cb(newToken));
        queue = [];
        original.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(original);
      } catch {
        useAuthStore.getState().logout();
        window.location.href = '/auth/login';
        return Promise.reject(error);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  },
);

// ── Typed API helpers ─────────────────────────────────────────────────────────

export const api = {
  // Listings
  listings: {
    search: (params: Record<string, any>) => apiClient.get('/api/v1/listings', { params }).then((r) => r.data),
    featured: () => apiClient.get('/api/v1/listings/featured').then((r) => r.data),
    recentlySold: () => apiClient.get('/api/v1/listings/recently-sold').then((r) => r.data),
    get: (id: string) => apiClient.get(`/api/v1/listings/${id}`).then((r) => r.data),
    create: (data: any) => apiClient.post('/api/v1/listings', data).then((r) => r.data),
    updatePrice: (id: string, priceUsd: number) => apiClient.put(`/api/v1/listings/${id}/price`, { priceUsd }).then((r) => r.data),
    cancel: (id: string) => apiClient.delete(`/api/v1/listings/${id}`).then((r) => r.data),
    myListings: (params?: any) => apiClient.get('/api/v1/listings/my/active', { params }).then((r) => r.data),
  },
  // Orders
  orders: {
    create: (listingId: string, idempotencyKey?: string) =>
      apiClient.post('/api/v1/orders', { listingId }, { headers: idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : {} }).then((r) => r.data),
    get: (id: string) => apiClient.get(`/api/v1/orders/${id}`).then((r) => r.data),
    purchases: (params?: any) => apiClient.get('/api/v1/orders', { params }).then((r) => r.data),
    sales: (params?: any) => apiClient.get('/api/v1/orders/sales', { params }).then((r) => r.data),
  },
  // Wallet
  wallet: {
    get: () => apiClient.get('/api/v1/wallet').then((r) => r.data),
    transactions: (params?: any) => apiClient.get('/api/v1/wallet/transactions', { params }).then((r) => r.data),
    stats: () => apiClient.get('/api/v1/wallet/stats').then((r) => r.data),
  },
  // Deposits
  deposits: {
    config: () => apiClient.get('/api/v1/deposits/config').then((r) => r.data),
    createIntent: (amountCents: number) => apiClient.post('/api/v1/deposits/intent', { amountCents }).then((r) => r.data),
    list: (params?: any) => apiClient.get('/api/v1/deposits', { params }).then((r) => r.data),
  },
  // Withdrawals
  withdrawals: {
    request: (data: any) => apiClient.post('/api/v1/withdrawals', data).then((r) => r.data),
    list: (params?: any) => apiClient.get('/api/v1/withdrawals', { params }).then((r) => r.data),
  },
  // Users
  users: {
    me: () => apiClient.get('/api/v1/users/me').then((r) => r.data),
    profile: (username: string) => apiClient.get(`/api/v1/users/${username}`).then((r) => r.data),
    updateProfile: (data: any) => apiClient.put('/api/v1/users/me/profile', data).then((r) => r.data),
  },
  // Items
  items: {
    search: (params?: any) => apiClient.get('/api/v1/items', { params }).then((r) => r.data),
    get: (id: string) => apiClient.get(`/api/v1/items/${id}`).then((r) => r.data),
    collections: () => apiClient.get('/api/v1/items/collections').then((r) => r.data),
    categories: () => apiClient.get('/api/v1/items/categories').then((r) => r.data),
    marketStats: (id: string) => apiClient.get(`/api/v1/items/${id}/market-stats`).then((r) => r.data),
    priceHistory: (id: string, days?: number) => apiClient.get(`/api/v1/items/${id}/price-history`, { params: { days } }).then((r) => r.data),
  },
  // Inventory
  inventory: {
    get: () => apiClient.get('/api/v1/inventory').then((r) => r.data),
    sync: () => apiClient.post('/api/v1/inventory/sync').then((r) => r.data),
  },
  // Notifications
  notifications: {
    list: (params?: any) => apiClient.get('/api/v1/notifications', { params }).then((r) => r.data),
    unreadCount: () => apiClient.get('/api/v1/notifications/unread-count').then((r) => r.data),
    markRead: (id: string) => apiClient.post(`/api/v1/notifications/${id}/read`).then((r) => r.data),
    markAllRead: () => apiClient.post('/api/v1/notifications/read-all').then((r) => r.data),
  },
  // Analytics
  analytics: {
    marketplace: () => apiClient.get('/api/v1/analytics/marketplace').then((r) => r.data),
    revenue: (days?: number) => apiClient.get('/api/v1/analytics/revenue', { params: { days } }).then((r) => r.data),
  },
  // Auth
  auth: {
    refresh: (refreshToken: string) => apiClient.post('/api/v1/auth/refresh', { refreshToken }).then((r) => r.data),
    logout: () => apiClient.post('/api/v1/auth/logout').then((r) => r.data),
    devLogin: (username: string) => apiClient.post('/api/v1/auth/dev-login', { username }).then((r) => r.data),
  },
  // Disputes
  disputes: {
    open: (data: any) => apiClient.post('/api/v1/disputes', data).then((r) => r.data),
    list: (params?: any) => apiClient.get('/api/v1/disputes', { params }).then((r) => r.data),
  },
};
