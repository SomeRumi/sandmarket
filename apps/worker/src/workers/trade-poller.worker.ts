import { Worker, Queue } from 'bullmq';
import type IORedis from 'ioredis';
import { prisma } from '../lib/prisma';
import { createLogger } from '../lib/logger';

const QUEUE_NAME = 'trade-poller';
const logger = createLogger('worker:trade-poller');

// Mock trade state (matches MockTradeProvider in the API)
const MOCK_TRADES = new Map<string, { createdAt: Date; completedAt?: Date }>();

async function checkMockTradeStatus(providerRef: string) {
  // In production this would call the real trade provider API
  // For mock: trades complete after 5 seconds
  const trade = MOCK_TRADES.get(providerRef);
  if (!trade) return 'completed'; // assume completed if not tracked locally
  const age = Date.now() - trade.createdAt.getTime();
  return age > 5000 ? 'completed' : 'in_progress';
}

export function startTradePollerWorker(connection: IORedis) {
  const worker = new Worker(
    QUEUE_NAME,
    async (job) => {
      logger.info({ jobId: job.id }, 'Polling in-progress trades');

      // Find all in-progress trade sessions
      const sessions = await prisma.tradeSession.findMany({
        where: {
          status: 'IN_PROGRESS',
          providerRef: { not: null },
        },
        include: { order: true },
        take: 100,
      });

      let completed = 0;
      let failed = 0;

      for (const session of sessions) {
        try {
          const status = await checkMockTradeStatus(session.providerRef!);

          if (status === 'completed') {
            // Complete the trade — mirrors TradeService.confirmDelivery + OrderService.completeOrder
            await prisma.$transaction(async (tx) => {
              // Mark trade session complete
              await tx.tradeSession.update({
                where: { id: session.id },
                data: { status: 'COMPLETED', completedAt: new Date() },
              });
              await tx.tradeEvent.create({
                data: { tradeSessionId: session.id, type: 'completed', note: 'Polled by worker' },
              });

              // Mark order DELIVERED → then settle finances
              await tx.order.update({
                where: { id: session.orderId },
                data: { status: 'DELIVERED' },
              });

              // Get order with seller/platform wallets
              const order = await tx.order.findUniqueOrThrow({ where: { id: session.orderId } });
              const sellerWallet = await tx.wallet.findUniqueOrThrow({ where: { userId: order.sellerId } });
              const platformUser = await tx.user.findFirst({ where: { username: 'platform' } });
              const platformWallet = platformUser
                ? await tx.wallet.findUnique({ where: { userId: platformUser.id } })
                : null;

              // Credit seller
              await tx.wallet.update({
                where: { id: sellerWallet.id },
                data: { availableBalance: { increment: order.sellerProceeds } },
              });
              await tx.ledgerEntry.create({
                data: {
                  walletId: sellerWallet.id,
                  type: 'SALE_PROCEEDS',
                  balanceType: 'AVAILABLE',
                  amount: order.sellerProceeds,
                  balanceBefore: sellerWallet.availableBalance,
                  balanceAfter: sellerWallet.availableBalance + order.sellerProceeds,
                  description: `Sale proceeds: order ${order.id}`,
                  referenceId: order.id,
                  referenceType: 'order',
                  idempotencyKey: `${order.id}:seller_credit`,
                },
              });

              // Credit platform fee
              if (platformWallet) {
                await tx.wallet.update({
                  where: { id: platformWallet.id },
                  data: { availableBalance: { increment: order.platformFee } },
                });
                await tx.ledgerEntry.create({
                  data: {
                    walletId: platformWallet.id,
                    type: 'PLATFORM_FEE',
                    balanceType: 'AVAILABLE',
                    amount: order.platformFee,
                    balanceBefore: platformWallet.availableBalance,
                    balanceAfter: platformWallet.availableBalance + order.platformFee,
                    description: `Platform fee: order ${order.id}`,
                    referenceId: order.id,
                    referenceType: 'order',
                    idempotencyKey: `${order.id}:platform_fee`,
                  },
                }).catch(() => {}); // skip if already recorded
              }

              // Finalize order + listing
              await tx.order.update({
                where: { id: order.id },
                data: { status: 'COMPLETED', completedAt: new Date() },
              });
              await tx.listing.update({
                where: { id: order.listingId },
                data: { status: 'SOLD', soldAt: new Date() },
              });

              // Sale record
              await tx.saleRecord.create({
                data: {
                  itemId: order.itemId,
                  orderId: order.id,
                  price: order.priceUsd,
                  platformFee: order.platformFee,
                  sellerProceeds: order.sellerProceeds,
                },
              }).catch(() => {});

              // Update user totals
              await tx.user.update({ where: { id: order.sellerId }, data: { totalSales: { increment: 1 } } });
              await tx.user.update({ where: { id: order.buyerId }, data: { totalPurchases: { increment: 1 } } });
            }, { isolationLevel: 'Serializable' });

            completed++;
            logger.info({ orderId: session.orderId }, 'Trade completed');
          } else if (status === 'failed') {
            await failTrade(session.id, session.orderId, 'Provider reported failure');
            failed++;
          }
        } catch (err: any) {
          logger.error({ sessionId: session.id, err: err.message }, 'Error processing trade session');
        }
      }

      // Expire stale sessions (> 30 minutes)
      const expiredSessions = await prisma.tradeSession.findMany({
        where: {
          status: { in: ['PENDING', 'IN_PROGRESS'] },
          expiresAt: { lt: new Date() },
        },
      });
      for (const s of expiredSessions) {
        await failTrade(s.id, s.orderId, 'Trade session expired');
        failed++;
      }

      return { polled: sessions.length, completed, failed };
    },
    { connection, concurrency: 1 },
  );

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err }, 'Trade poller job failed');
  });

  logger.info('Trade poller worker started');
  return worker;
}

async function failTrade(sessionId: string, orderId: string, reason: string) {
  await prisma.$transaction(async (tx) => {
    await tx.tradeSession.update({
      where: { id: sessionId },
      data: { status: 'FAILED', lastError: reason, failedAt: new Date() },
    });
    await tx.tradeEvent.create({
      data: { tradeSessionId: sessionId, type: 'failed', note: reason },
    });

    // Refund buyer
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    if (['REFUNDED', 'COMPLETED'].includes(order.status)) return;

    const buyerWallet = await tx.wallet.findUniqueOrThrow({ where: { userId: order.buyerId } });
    await tx.wallet.update({
      where: { id: buyerWallet.id },
      data: { availableBalance: { increment: order.priceUsd } },
    });
    await tx.ledgerEntry.create({
      data: {
        walletId: buyerWallet.id,
        type: 'REFUND',
        balanceType: 'AVAILABLE',
        amount: order.priceUsd,
        balanceBefore: buyerWallet.availableBalance,
        balanceAfter: buyerWallet.availableBalance + order.priceUsd,
        description: `Refund: trade failed — ${reason}`,
        referenceId: orderId,
        referenceType: 'order',
        idempotencyKey: `${orderId}:refund`,
      },
    });

    await tx.order.update({
      where: { id: orderId },
      data: { status: 'REFUNDED', refundedAt: new Date(), failureReason: reason },
    });
    await tx.listing.update({
      where: { id: order.listingId },
      data: { status: 'ACTIVE' },
    });
  });
}
