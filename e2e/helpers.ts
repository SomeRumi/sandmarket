import { Page, expect } from '@playwright/test';

const API_URL = process.env.E2E_API_URL || 'http://localhost:3001';

export async function devLogin(page: Page, username: string) {
  const res = await page.request.post(`${API_URL}/api/v1/auth/dev-login`, {
    data: { username },
  });
  expect(res.ok()).toBeTruthy();
  const body = await res.json();
  const { accessToken, refreshToken } = body.data;

  // Inject tokens into the app's Zustand store via localStorage
  await page.evaluate(
    ({ accessToken, refreshToken }) => {
      const stored = {
        state: { accessToken, refreshToken, isAuthenticated: true, user: null },
        version: 0,
      };
      localStorage.setItem('sandmarket-auth', JSON.stringify(stored));
    },
    { accessToken, refreshToken },
  );

  return { accessToken, refreshToken };
}

export async function apiGet(page: Page, path: string, token: string) {
  const res = await page.request.get(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.json();
}

export async function apiPost(page: Page, path: string, token: string, data: unknown) {
  const res = await page.request.post(`${API_URL}${path}`, {
    data,
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.json();
}

export async function waitForToast(page: Page, text: string | RegExp) {
  await expect(page.locator('[role="status"]').filter({ hasText: text })).toBeVisible({ timeout: 8000 });
}

export async function dismissToast(page: Page) {
  const toast = page.locator('[role="status"]').first();
  if (await toast.isVisible()) await toast.click();
}
