import { Worker } from 'bullmq';
import type IORedis from 'ioredis';
import { prisma } from '../lib/prisma';
import { createLogger } from '../lib/logger';

const QUEUE_NAME = 'price-snapshot';
const logger = createLogger('worker:price-snapshot');

export function startPriceSnapshotWorker(connection: IORedis) {
  const worker = new Worker(
    QUEUE_NAME,
    async (job) => {
      logger.info({ jobId: job.id }, 'Recording price snapshots');

      // Find all active listings and record current lowest ask as a price point
      const activeListings = await prisma.listing.findMany({
        where: { status: 'ACTIVE' },
        select: { itemId: true, priceUsd: true },
        orderBy: { priceUsd: 'asc' },
      });

      // Group by item — take lowest ask per item
      const lowestByItem = new Map<string, number>();
      for (const l of activeListings) {
        if (!lowestByItem.has(l.itemId)) {
          lowestByItem.set(l.itemId, l.priceUsd);
        }
      }

      const now = new Date();
      let recorded = 0;

      for (const [itemId, price] of lowestByItem) {
        try {
          await prisma.priceHistory.create({
            data: { itemId, price, recordedAt: now },
          });

          // Update item's cached price stats
          const stats = await prisma.saleRecord.aggregate({
            where: { itemId },
            _avg: { price: true },
            _count: true,
          });
          const lastSale = await prisma.saleRecord.findFirst({
            where: { itemId },
            orderBy: { soldAt: 'desc' },
          });

          await prisma.item.update({
            where: { id: itemId },
            data: {
              avgSalePrice: stats._avg.price ? Math.round(stats._avg.price) : undefined,
              lastSalePrice: lastSale?.price,
              totalSales: stats._count,
            },
          });
          recorded++;
        } catch (err: any) {
          logger.error({ itemId, err: err.message }, 'Failed to record price snapshot');
        }
      }

      // Clean up price history older than 90 days
      const cutoff = new Date(Date.now() - 90 * 86400000);
      const deleted = await prisma.priceHistory.deleteMany({
        where: { recordedAt: { lt: cutoff } },
      });

      logger.info({ recorded, deleted: deleted.count }, 'Price snapshots complete');
      return { recorded, deleted: deleted.count };
    },
    { connection, concurrency: 1 },
  );

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err }, 'Price snapshot job failed');
  });

  logger.info('Price snapshot worker started');
  return worker;
}
