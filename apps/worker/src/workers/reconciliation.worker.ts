import { Worker } from 'bullmq';
import type IORedis from 'ioredis';
import { prisma } from '../lib/prisma';
import { createLogger } from '../lib/logger';

const QUEUE_NAME = 'reconciliation';
const logger = createLogger('worker:reconciliation');

export function startReconciliationWorker(connection: IORedis) {
  const worker = new Worker(
    QUEUE_NAME,
    async (job) => {
      logger.info({ jobId: job.id, type: job.data.type }, 'Running reconciliation');
      const runId = await prisma.reconciliationRun.create({
        data: { type: job.data.type || 'scheduled', status: 'RUNNING' },
      });

      const findings: string[] = [];
      let resolvedCount = 0;
      let errorCount = 0;

      try {
        // 1. Find deposits stuck in PROCESSING for > 1 hour
        const stuckDeposits = await prisma.deposit.findMany({
          where: {
            status: 'PROCESSING',
            updatedAt: { lt: new Date(Date.now() - 3600000) },
          },
        });
        if (stuckDeposits.length > 0) {
          findings.push(`${stuckDeposits.length} deposits stuck in PROCESSING`);
          logger.warn({ count: stuckDeposits.length }, 'Stuck deposits found');
        }

        // 2. Find orders stuck in RESERVED for > 1 hour (trade never initiated)
        const stuckOrders = await prisma.order.findMany({
          where: {
            status: 'RESERVED',
            createdAt: { lt: new Date(Date.now() - 3600000) },
          },
          include: { tradeSession: true },
        });
        for (const order of stuckOrders) {
          if (!order.tradeSession) {
            findings.push(`Order ${order.id} stuck in RESERVED with no trade session`);
            logger.warn({ orderId: order.id }, 'Order stuck in RESERVED without trade session');
          }
        }

        // 3. Check withdrawals approved > 24h ago but not paid
        const overdueWithdrawals = await prisma.withdrawal.findMany({
          where: {
            status: 'APPROVED',
            reviewedAt: { lt: new Date(Date.now() - 86400000) },
          },
        });
        if (overdueWithdrawals.length > 0) {
          findings.push(`${overdueWithdrawals.length} withdrawals approved but not paid for >24h`);
        }

        // 4. Basic wallet integrity: spot-check that availableBalance >= 0
        const negativeWallets = await prisma.$queryRaw<{ id: string; userId: string }[]>`
          SELECT id, "userId" FROM "Wallet"
          WHERE "availableBalance" < 0
            OR "pendingBalance" < 0
            OR "heldBalance" < 0
          LIMIT 20
        `;
        if (negativeWallets.length > 0) {
          errorCount += negativeWallets.length;
          findings.push(`⚠️ ${negativeWallets.length} wallets with negative balance detected`);
          logger.error({ wallets: negativeWallets }, 'Negative wallet balances detected');
        }

        await prisma.reconciliationRun.update({
          where: { id: runId.id },
          data: {
            status: 'COMPLETED',
            findings: findings as any,
            resolvedCount,
            errorCount,
            completedAt: new Date(),
          },
        });

        return { findings, resolvedCount, errorCount };
      } catch (err: any) {
        await prisma.reconciliationRun.update({
          where: { id: runId.id },
          data: { status: 'FAILED', completedAt: new Date(), errorCount: 1 },
        });
        throw err;
      }
    },
    { connection, concurrency: 1 },
  );

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err }, 'Reconciliation job failed');
  });

  logger.info('Reconciliation worker started');
  return worker;
}
