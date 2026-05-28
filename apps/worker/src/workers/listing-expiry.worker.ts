import { Worker, Queue } from 'bullmq';
import type IORedis from 'ioredis';
import { prisma } from '../lib/prisma';
import { createLogger } from '../lib/logger';

const QUEUE_NAME = 'listing-expiry';
const logger = createLogger('worker:listing-expiry');

export function startListingExpiryWorker(connection: IORedis) {
  const worker = new Worker(
    QUEUE_NAME,
    async (job) => {
      logger.info({ jobId: job.id }, 'Running listing expiry check');

      const result = await prisma.listing.updateMany({
        where: {
          status: 'ACTIVE',
          expiresAt: { lt: new Date() },
        },
        data: { status: 'EXPIRED' },
      });

      if (result.count > 0) {
        logger.info({ count: result.count }, 'Expired stale listings');
      }

      // Also release reservations stuck > 30 minutes (order creation failed mid-flight)
      const stuckReservations = await prisma.listing.findMany({
        where: {
          status: 'RESERVED',
          updatedAt: { lt: new Date(Date.now() - 30 * 60 * 1000) },
        },
        include: { order: true },
      });

      for (const listing of stuckReservations) {
        if (!listing.order || listing.order.status === 'REFUNDED' || listing.order.status === 'FAILED') {
          await prisma.listing.update({
            where: { id: listing.id },
            data: { status: 'ACTIVE' },
          });
          logger.warn({ listingId: listing.id }, 'Released stuck reservation');
        }
      }

      return { expired: result.count, releasedReservations: stuckReservations.length };
    },
    { connection, concurrency: 1 },
  );

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err }, 'Listing expiry job failed');
  });

  logger.info('Listing expiry worker started');
  return worker;
}

export async function enqueueListingExpiry(connection: IORedis) {
  const queue = new Queue(QUEUE_NAME, { connection });
  await queue.add('expire', {}, { jobId: 'listing-expiry-singleton' });
  await queue.close();
}
