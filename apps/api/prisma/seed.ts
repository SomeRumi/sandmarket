import { PrismaClient, ItemRarity, ListingStatus, OrderStatus, DepositStatus } from '@prisma/client';
import { randomUUID } from 'crypto';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding SandMarket...');

  // ── Feature flags ──────────────────────────────────────────────────────────
  const flags = [
    { key: 'deposits_enabled', value: true, description: 'Allow fiat deposits' },
    { key: 'withdrawals_enabled', value: true, description: 'Allow cash withdrawals' },
    { key: 'trading_enabled', value: true, description: 'Allow item trading' },
    { key: 'selling_enabled', value: true, description: 'Allow listing creation' },
    { key: 'buying_enabled', value: true, description: 'Allow purchases' },
    { key: 'maintenance_mode', value: false, description: 'Site-wide maintenance mode' },
  ];
  for (const f of flags) {
    await prisma.featureFlag.upsert({ where: { key: f.key }, create: f, update: { value: f.value } });
  }

  // ── Site settings ──────────────────────────────────────────────────────────
  const settings = [
    { key: 'platform_fee_rate', value: '0.02', description: 'Platform fee (fraction)' },
    { key: 'min_deposit_cents', value: '500', description: 'Min deposit $5' },
    { key: 'max_deposit_cents', value: '500000', description: 'Max deposit $5,000' },
    { key: 'min_withdrawal_cents', value: '1000', description: 'Min withdrawal $10' },
    { key: 'max_withdrawal_cents', value: '200000', description: 'Max withdrawal $2,000' },
    { key: 'announcement_banner', value: '', description: 'Homepage announcement' },
    { key: 'announcement_enabled', value: 'false' },
  ];
  for (const s of settings) {
    await prisma.siteSetting.upsert({ where: { key: s.key }, create: s, update: { value: s.value } });
  }

  // ── Platform user (fee collector) ──────────────────────────────────────────
  await prisma.user.upsert({
    where: { username: 'platform' },
    create: {
      username: 'platform', role: 'ADMIN', status: 'ACTIVE',
      profile: { create: { displayName: 'SandMarket Platform', isPublic: false } },
      wallet: { create: {} },
    },
    update: {},
  });

  // ── Admin user ─────────────────────────────────────────────────────────────
  await prisma.user.upsert({
    where: { username: 'admin' },
    create: {
      username: 'admin', email: 'admin@example.com', role: 'ADMIN', status: 'ACTIVE',
      steamId: '76561198000000001',
      acceptedTermsAt: new Date(), acceptedPrivacyAt: new Date(), termsVersion: '1.0', privacyVersion: '1.0',
      profile: { create: { displayName: 'Admin' } },
      wallet: { create: { availableBalance: 100000 } },
    },
    update: {},
  });

  // ── Demo users ─────────────────────────────────────────────────────────────
  const demoUsers = [
    { username: 'alice_gamer', steamId: '76561198000000002', balance: 25000, sales: 12 },
    { username: 'bob_trader', steamId: '76561198000000003', balance: 8500, sales: 4 },
    { username: 'carol_collector', steamId: '76561198000000004', balance: 150000, sales: 31 },
    { username: 'dave_buyer', steamId: '76561198000000005', balance: 50000, sales: 0 },
  ];

  const createdUsers: any[] = [];
  for (const u of demoUsers) {
    const user = await prisma.user.upsert({
      where: { username: u.username },
      create: {
        username: u.username, steamId: u.steamId, status: 'ACTIVE',
        totalSales: u.sales, reputationScore: u.sales * 8,
        acceptedTermsAt: new Date(), acceptedPrivacyAt: new Date(), termsVersion: '1.0', privacyVersion: '1.0',
        avatarUrl: `https://api.dicebear.com/8.x/avataaars/svg?seed=${u.username}`,
        profile: { create: { displayName: u.username, isPublic: true } },
        wallet: { create: { availableBalance: u.balance, totalDeposited: u.balance + 5000 } },
        linkedAccounts: {
          create: { provider: 'steam', providerAccountId: u.steamId!, displayName: u.username }
        },
      },
      update: {},
    });
    createdUsers.push(user);
  }

  const [alice, bob, carol, dave] = createdUsers;

  // ── Categories ─────────────────────────────────────────────────────────────
  const categories = [
    { name: 'Hats', slug: 'hats', sortOrder: 1 },
    { name: 'Suits', slug: 'suits', sortOrder: 2 },
    { name: 'Wings', slug: 'wings', sortOrder: 3 },
    { name: 'Pets', slug: 'pets', sortOrder: 4 },
    { name: 'Sprays', slug: 'sprays', sortOrder: 5 },
    { name: 'Accessories', slug: 'accessories', sortOrder: 6 },
  ];
  const catMap: Record<string, string> = {};
  for (const c of categories) {
    const cat = await prisma.category.upsert({ where: { slug: c.slug }, create: c, update: {} });
    catMap[c.slug] = cat.id;
  }

  // ── Collections ────────────────────────────────────────────────────────────
  const collections = [
    { name: 'Neon Dreams', slug: 'neon-dreams', description: 'Glowing cosmetics from the 2023 Summer Drop', featured: true },
    { name: 'Void Series', slug: 'void-series', description: 'Dark cosmetics from the Halloween event', featured: true },
    { name: 'Pixel Pack', slug: 'pixel-pack', description: 'Retro 8-bit styled items', featured: false },
    { name: 'Golden Age', slug: 'golden-age', description: 'Exclusive launch-era cosmetics', featured: false },
  ];
  const colMap: Record<string, string> = {};
  for (const c of collections) {
    const col = await prisma.collection.upsert({ where: { slug: c.slug }, create: c, update: {} });
    colMap[c.slug] = col.id;
  }

  // ── Items ──────────────────────────────────────────────────────────────────
  const items = [
    { name: 'Neon Helmet', slug: 'neon-helmet', rarity: 'EPIC' as ItemRarity, categorySlug: 'hats', collectionSlug: 'neon-dreams', avgPrice: 2499, totalSales: 47 },
    { name: 'Void Suit', slug: 'void-suit', rarity: 'LEGENDARY' as ItemRarity, categorySlug: 'suits', collectionSlug: 'void-series', avgPrice: 8999, totalSales: 23 },
    { name: 'Pixel Wings', slug: 'pixel-wings', rarity: 'RARE' as ItemRarity, categorySlug: 'wings', collectionSlug: 'pixel-pack', avgPrice: 1299, totalSales: 82 },
    { name: 'Golden Crown', slug: 'golden-crown', rarity: 'MYTHIC' as ItemRarity, categorySlug: 'hats', collectionSlug: 'golden-age', avgPrice: 24999, totalSales: 8 },
    { name: 'Shadow Cape', slug: 'shadow-cape', rarity: 'EPIC' as ItemRarity, categorySlug: 'suits', collectionSlug: 'void-series', avgPrice: 4499, totalSales: 31 },
    { name: 'Neon Pet Fox', slug: 'neon-pet-fox', rarity: 'LEGENDARY' as ItemRarity, categorySlug: 'pets', collectionSlug: 'neon-dreams', avgPrice: 12999, totalSales: 15 },
    { name: 'Pixel Spray Can', slug: 'pixel-spray-can', rarity: 'UNCOMMON' as ItemRarity, categorySlug: 'sprays', collectionSlug: 'pixel-pack', avgPrice: 499, totalSales: 210 },
    { name: 'Void Mask', slug: 'void-mask', rarity: 'RARE' as ItemRarity, categorySlug: 'accessories', collectionSlug: 'void-series', avgPrice: 1899, totalSales: 55 },
    { name: 'Chrome Suit', slug: 'chrome-suit', rarity: 'EPIC' as ItemRarity, categorySlug: 'suits', collectionSlug: 'neon-dreams', avgPrice: 5499, totalSales: 19 },
    { name: 'Crystal Sword', slug: 'crystal-sword', rarity: 'LEGENDARY' as ItemRarity, categorySlug: 'accessories', collectionSlug: 'golden-age', avgPrice: 9999, totalSales: 12 },
    { name: 'Spark Boots', slug: 'spark-boots', rarity: 'RARE' as ItemRarity, categorySlug: 'accessories', collectionSlug: 'neon-dreams', avgPrice: 1499, totalSales: 67 },
    { name: 'Common Cap', slug: 'common-cap', rarity: 'COMMON' as ItemRarity, categorySlug: 'hats', collectionSlug: 'pixel-pack', avgPrice: 199, totalSales: 405 },
  ];

  const itemMap: Record<string, string> = {};
  for (const it of items) {
    const item = await prisma.item.upsert({
      where: { slug: it.slug },
      create: {
        name: it.name, slug: it.slug, rarity: it.rarity,
        categoryId: catMap[it.categorySlug],
        collectionId: colMap[it.collectionSlug],
        imageUrl: `https://picsum.photos/seed/${it.slug}/400/400`,
        thumbnailUrl: `https://picsum.photos/seed/${it.slug}/200/200`,
        marketEnabled: true, marketHash: it.slug,
        avgSalePrice: it.avgPrice, lastSalePrice: it.avgPrice,
        totalSales: it.totalSales,
        liquidity: Math.min(1, it.totalSales / 100),
        description: `A ${it.rarity.toLowerCase()} cosmetic item from the ${it.collectionSlug.replace(/-/g, ' ')} collection.`,
      },
      update: {},
    });
    itemMap[it.slug] = item.id;

    // Generate 30-day price history
    const now = Date.now();
    const priceHistoryData = Array.from({ length: 30 }, (_, i) => {
      const noise = (Math.random() - 0.5) * 0.15;
      return {
        itemId: item.id,
        price: Math.max(100, Math.round(it.avgPrice * (1 + noise))),
        recordedAt: new Date(now - (29 - i) * 86400000),
      };
    });
    await prisma.priceHistory.createMany({ data: priceHistoryData, skipDuplicates: true });
  }

  // ── Active listings ────────────────────────────────────────────────────────
  const listingData = [
    { seller: alice, slug: 'neon-helmet', price: 2599 },
    { seller: alice, slug: 'void-suit', price: 8750 },
    { seller: bob, slug: 'pixel-wings', price: 1199 },
    { seller: bob, slug: 'shadow-cape', price: 4299 },
    { seller: carol, slug: 'golden-crown', price: 27500 },
    { seller: carol, slug: 'neon-pet-fox', price: 13999 },
    { seller: carol, slug: 'crystal-sword', price: 9750 },
    { seller: alice, slug: 'void-mask', price: 1799 },
    { seller: bob, slug: 'chrome-suit', price: 5299 },
    { seller: carol, slug: 'spark-boots', price: 1399 },
    { seller: alice, slug: 'pixel-spray-can', price: 449 },
    { seller: bob, slug: 'common-cap', price: 175 },
  ];

  const feeRate = 0.02;
  for (const ld of listingData) {
    const itemId = itemMap[ld.slug];
    const platformFee = Math.round(ld.price * feeRate);
    const existing = await prisma.listing.findFirst({ where: { sellerId: ld.seller.id, itemId, status: 'ACTIVE' } });
    if (!existing) {
      await prisma.listing.create({
        data: {
          sellerId: ld.seller.id, itemId,
          priceUsd: ld.price, platformFeeRate: feeRate,
          platformFee, sellerProceeds: ld.price - platformFee,
          status: ListingStatus.ACTIVE,
          viewCount: Math.floor(Math.random() * 200),
        },
      });
    }
  }

  // ── Historical sale records ────────────────────────────────────────────────
  const slugsForHistory = ['neon-helmet', 'pixel-wings', 'common-cap', 'spark-boots', 'void-mask'];
  for (const slug of slugsForHistory) {
    const itemId = itemMap[slug];
    const basePrice = items.find((i) => i.slug === slug)!.avgPrice;

    for (let i = 0; i < 8; i++) {
      const price = Math.max(100, Math.round(basePrice * (0.85 + Math.random() * 0.3)));
      const fee = Math.round(price * feeRate);
      const orderId = randomUUID();
      const listingId = randomUUID();
      const soldAt = new Date(Date.now() - Math.random() * 30 * 86400000);

      // Create a minimal completed order/listing for history integrity
      const listing = await prisma.listing.create({
        data: {
          id: listingId, sellerId: alice.id, itemId,
          priceUsd: price, platformFeeRate: feeRate,
          platformFee: fee, sellerProceeds: price - fee,
          status: ListingStatus.SOLD, soldAt,
        },
      });
      const order = await prisma.order.create({
        data: {
          id: orderId, listingId: listing.id,
          buyerId: dave.id, sellerId: alice.id, itemId,
          status: OrderStatus.COMPLETED,
          priceUsd: price, platformFeeRate: feeRate,
          platformFee: fee, sellerProceeds: price - fee,
          idempotencyKey: randomUUID(), completedAt: soldAt,
        },
      });
      await prisma.saleRecord.create({
        data: { itemId, orderId: order.id, price, platformFee: fee, sellerProceeds: price - fee, soldAt },
      }).catch(() => {});
    }
  }

  // ── Demo deposits ──────────────────────────────────────────────────────────
  await prisma.deposit.createMany({
    data: [
      { userId: alice.id, amount: 25000, currency: 'USD', status: DepositStatus.COMPLETED, provider: 'stripe', idempotencyKey: randomUUID(), completedAt: new Date(Date.now() - 5 * 86400000) },
      { userId: dave.id, amount: 50000, currency: 'USD', status: DepositStatus.COMPLETED, provider: 'stripe', idempotencyKey: randomUUID(), completedAt: new Date(Date.now() - 2 * 86400000) },
      { userId: carol.id, amount: 150000, currency: 'USD', status: DepositStatus.COMPLETED, provider: 'stripe', idempotencyKey: randomUUID(), completedAt: new Date(Date.now() - 10 * 86400000) },
    ],
    skipDuplicates: true,
  });

  // ── Demo notifications ─────────────────────────────────────────────────────
  await prisma.notification.createMany({
    data: [
      { userId: alice.id, type: 'DEPOSIT_COMPLETED', title: 'Deposit complete', body: 'Your $250 deposit has been credited.', read: false },
      { userId: alice.id, type: 'LISTING_SOLD', title: 'Item sold!', body: 'Your Pixel Spray Can sold for $4.49.', read: true },
      { userId: dave.id, type: 'DEPOSIT_COMPLETED', title: 'Deposit complete', body: 'Your $500 deposit has been credited.', read: false },
    ],
    skipDuplicates: true,
  });

  console.log('✅ Seed complete!');
  console.log('');
  console.log('Demo accounts (use /api/v1/auth/dev-login):');
  console.log('  username: admin       (role: ADMIN, balance: $1,000)');
  console.log('  username: alice_gamer (role: USER,  balance: $250, 12 sales)');
  console.log('  username: bob_trader  (role: USER,  balance: $85,  4 sales)');
  console.log('  username: carol_collector (role: USER, balance: $1,500, 31 sales)');
  console.log('  username: dave_buyer  (role: USER,  balance: $500, buyer)');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
