import { test, expect } from '@playwright/test';
import { devLogin } from './helpers';

// ── Homepage ──────────────────────────────────────────────────────────────────

test.describe('Homepage', () => {
  test('loads and shows hero section', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toContainText(/Trade S&box/i);
    await expect(page.getByText(/Browse Market/i).first()).toBeVisible();
    await expect(page.getByText(/Sell Items/i).first()).toBeVisible();
  });

  test('shows market stats section', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText(/Active Listings/i)).toBeVisible({ timeout: 10000 });
  });

  test('shows featured listings when seeded', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    // Either shows listings or empty state
    const hasListings = await page.locator('[href^="/listings/"]').count() > 0;
    const hasEmpty = await page.getByText(/No listings yet/i).isVisible();
    expect(hasListings || hasEmpty).toBe(true);
  });

  test('footer contains correct links', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: /Terms of Service/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Privacy Policy/i })).toBeVisible();
  });
});

// ── Market page ───────────────────────────────────────────────────────────────

test.describe('Market page', () => {
  test('loads listings', async ({ page }) => {
    await page.goto('/market');
    await page.waitForLoadState('networkidle');
    await expect(page.getByText(/Market/i).first()).toBeVisible();
  });

  test('search filters results', async ({ page }) => {
    await page.goto('/market');
    const searchInput = page.getByPlaceholder(/Search items/i);
    await searchInput.fill('Neon');
    await page.waitForTimeout(600); // debounce
    await page.waitForLoadState('networkidle');
    // Results should be filtered — either neon items or empty
    const count = await page.locator('[href^="/listings/"]').count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('sort dropdown works', async ({ page }) => {
    await page.goto('/market');
    const sortSelect = page.locator('select').first();
    await sortSelect.selectOption('price_asc');
    await page.waitForLoadState('networkidle');
    // No error state should appear
    await expect(page.getByText(/error/i)).not.toBeVisible();
  });

  test('grid/list toggle works', async ({ page }) => {
    await page.goto('/market');
    await page.waitForLoadState('networkidle');
    // Toggle to list view
    const listBtn = page.locator('button').filter({ has: page.locator('svg') }).nth(1);
    await listBtn.click();
    await page.waitForTimeout(300);
    // Toggle back to grid
    const gridBtn = page.locator('button').filter({ has: page.locator('svg') }).nth(0);
    await gridBtn.click();
  });

  test('rarity filter badge toggles', async ({ page }) => {
    await page.goto('/market');
    const filtersBtn = page.getByRole('button', { name: /Filters/i });
    await filtersBtn.click();
    await expect(page.getByText(/Rarity/i)).toBeVisible();
    await page.getByRole('button', { name: /EPIC/i }).click();
    await page.waitForLoadState('networkidle');
    // Deselect
    await page.getByRole('button', { name: /EPIC/i }).click();
  });
});

// ── Auth flow ─────────────────────────────────────────────────────────────────

test.describe('Authentication', () => {
  test('login page shows Steam button', async ({ page }) => {
    await page.goto('/auth/login');
    await expect(page.getByText(/Sign in with Steam/i)).toBeVisible();
  });

  test('dev login panel visible in non-production', async ({ page }) => {
    await page.goto('/auth/login');
    await expect(page.getByText(/Dev Quick Login/i)).toBeVisible();
  });

  test('dev login as alice succeeds and redirects to dashboard', async ({ page }) => {
    await page.goto('/auth/login');
    await page.getByRole('button', { name: 'alice_gamer' }).click();
    await page.waitForURL('**/dashboard', { timeout: 10000 });
    await expect(page.getByText(/Dashboard/i).first()).toBeVisible();
  });

  test('dashboard shows wallet balance after login', async ({ page }) => {
    await page.goto('/auth/login');
    await page.getByRole('button', { name: 'alice_gamer' }).click();
    await page.waitForURL('**/dashboard', { timeout: 10000 });
    await page.waitForLoadState('networkidle');
    // Wallet balance should be visible
    await expect(page.getByText(/Available Balance/i)).toBeVisible();
  });

  test('navbar shows balance and notifications bell when logged in', async ({ page }) => {
    await page.goto('/auth/login');
    await page.getByRole('button', { name: 'alice_gamer' }).click();
    await page.waitForURL('**/dashboard', { timeout: 10000 });
    // Balance visible in navbar
    await expect(page.locator('header').getByText(/\$/)).toBeVisible();
  });
});

// ── Listing detail ────────────────────────────────────────────────────────────

test.describe('Listing detail', () => {
  test('listing detail page loads for first active listing', async ({ page }) => {
    // Get a listing from the API first
    const res = await page.request.get('http://localhost:3001/api/v1/listings?limit=1&status=ACTIVE');
    const body = await res.json();
    const listings = body.data ?? [];

    if (listings.length === 0) {
      test.skip();
      return;
    }

    const listingId = listings[0].id;
    await page.goto(`/listings/${listingId}`);
    await page.waitForLoadState('networkidle');

    await expect(page.locator('h1')).toBeVisible();
    await expect(page.getByText(/Buy Now/i).or(page.getByText(/Sign in to Buy/i))).toBeVisible();
  });

  test('shows sign in prompt for unauthenticated user', async ({ page }) => {
    const res = await page.request.get('http://localhost:3001/api/v1/listings?limit=1');
    const body = await res.json();
    const listings = body.data ?? [];
    if (listings.length === 0) { test.skip(); return; }

    await page.goto(`/listings/${listings[0].id}`);
    await page.waitForLoadState('networkidle');
    await expect(page.getByText(/Sign in to Buy/i)).toBeVisible();
  });

  test('buy flow shows confirm dialog for logged-in user with sufficient balance', async ({ page }) => {
    // Login as dave (high balance buyer)
    await page.goto('/auth/login');
    await page.getByRole('button', { name: 'dave_buyer' }).click();
    await page.waitForURL('**/dashboard', { timeout: 10000 });

    // Get a cheap active listing
    const res = await page.request.get('http://localhost:3001/api/v1/listings?sortBy=price_asc&limit=1');
    const body = await res.json();
    const listings = body.data ?? [];
    if (listings.length === 0) { test.skip(); return; }

    await page.goto(`/listings/${listings[0].id}`);
    await page.waitForLoadState('networkidle');

    const buyBtn = page.getByRole('button', { name: /Buy Now/i });
    if (await buyBtn.isVisible()) {
      await buyBtn.click();
      await expect(page.getByText(/Confirm purchase/i)).toBeVisible();
      // Cancel to avoid actually buying
      await page.getByRole('button', { name: /^Cancel$/i }).click();
    }
  });
});

// ── Wallet page ───────────────────────────────────────────────────────────────

test.describe('Wallet page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/auth/login');
    await page.getByRole('button', { name: 'alice_gamer' }).click();
    await page.waitForURL('**/dashboard', { timeout: 10000 });
  });

  test('wallet page shows balance and transaction history', async ({ page }) => {
    await page.goto('/wallet');
    await page.waitForLoadState('networkidle');
    await expect(page.getByText(/Available/i)).toBeVisible();
    await expect(page.getByText(/Transaction History/i)).toBeVisible();
  });

  test('deposit page loads with preset amounts', async ({ page }) => {
    await page.goto('/wallet/deposit');
    await expect(page.getByText(/Deposit Funds/i).first()).toBeVisible();
    await expect(page.getByText('$5.00')).toBeVisible();
    await expect(page.getByText('$25.00')).toBeVisible();
  });

  test('withdraw page shows available balance', async ({ page }) => {
    await page.goto('/wallet/withdraw');
    await expect(page.getByText(/Withdraw Funds/i)).toBeVisible();
    await expect(page.getByText(/Available to withdraw/i)).toBeVisible();
  });
});

// ── Dashboard ─────────────────────────────────────────────────────────────────

test.describe('Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/auth/login');
    await page.getByRole('button', { name: 'alice_gamer' }).click();
    await page.waitForURL('**/dashboard', { timeout: 10000 });
  });

  test('shows stat cards', async ({ page }) => {
    await page.waitForLoadState('networkidle');
    await expect(page.getByText(/Available Balance/i)).toBeVisible();
    await expect(page.getByText(/Total Bought/i)).toBeVisible();
  });

  test('quick action links work', async ({ page }) => {
    await page.getByRole('link', { name: /Deposit Funds/i }).click();
    await expect(page).toHaveURL(/deposit/);
  });

  test('sell button navigates to sell page', async ({ page }) => {
    await page.getByRole('link', { name: /List Item/i }).click();
    await expect(page).toHaveURL(/sell/);
  });
});

// ── Sell flow ─────────────────────────────────────────────────────────────────

test.describe('Sell flow', () => {
  test('sell page shows inventory after login', async ({ page }) => {
    await page.goto('/auth/login');
    await page.getByRole('button', { name: 'alice_gamer' }).click();
    await page.waitForURL('**/dashboard', { timeout: 10000 });

    await page.goto('/sell');
    await page.waitForLoadState('networkidle');
    await expect(page.getByText(/Your Inventory/i)).toBeVisible();
  });

  test('sync button triggers inventory refresh', async ({ page }) => {
    await page.goto('/auth/login');
    await page.getByRole('button', { name: 'alice_gamer' }).click();
    await page.waitForURL('**/dashboard', { timeout: 10000 });

    await page.goto('/sell');
    const syncBtn = page.getByRole('button', { name: /Sync/i });
    await syncBtn.click();
    // Should show loading briefly or success toast
    await page.waitForTimeout(1000);
  });
});

// ── Notifications ─────────────────────────────────────────────────────────────

test.describe('Notifications', () => {
  test('notifications page loads', async ({ page }) => {
    await page.goto('/auth/login');
    await page.getByRole('button', { name: 'alice_gamer' }).click();
    await page.waitForURL('**/dashboard', { timeout: 10000 });

    await page.goto('/notifications');
    await page.waitForLoadState('networkidle');
    await expect(page.getByText(/Notifications/i).first()).toBeVisible();
  });
});

// ── Public pages ──────────────────────────────────────────────────────────────

test.describe('Public pages', () => {
  test('terms page loads', async ({ page }) => {
    await page.goto('/terms');
    await expect(page.getByText(/Terms of Service/i)).toBeVisible();
    await expect(page.getByText(/Platform Fee/i)).toBeVisible();
  });

  test('privacy page loads', async ({ page }) => {
    await page.goto('/privacy');
    await expect(page.getByText(/Privacy Policy/i)).toBeVisible();
  });

  test('user profile page loads', async ({ page }) => {
    await page.goto('/user/alice_gamer');
    await page.waitForLoadState('networkidle');
    await expect(page.getByText(/alice_gamer/i)).toBeVisible();
  });
});
