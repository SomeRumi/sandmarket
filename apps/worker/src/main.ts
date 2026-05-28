import { createLogger } from './lib/logger';
import { createRedisConnection } from './lib/redis';
import { startListingExpiryWorker } from './workers/listing-expiry.worker';
import { startTradePollerWorker } from './workers/trade-poller.worker';
import { startReconciliationWorker } from './workers/reconciliation.worker';
import { startPriceSnapshotWorker } from './workers/price-snapshot.worker';
import { startNotificationWorker } from './workers/notification.worker';
import { startScheduler } from './scheduler';
import { prisma } from './lib/prisma';

const logger = createLogger('worker:main');

async function main() {
  logger.info('🔧 SandMarket worker starting…');

  await prisma.$connect();
  logger.info('Database connected');

  const redis = createRedisConnection();

  // Start all workers
  const workers = [
    startListingExpiryWorker(redis),
    startTradePollerWorker(redis),
    startReconciliationWorker(redis),
    startPriceSnapshotWorker(redis),
    startNotificationWorker(redis),
  ];

  // Start scheduler (enqueues recurring jobs)
  const scheduler = await startScheduler(redis);

  logger.info(`✅ ${workers.length} workers running`);

  const shutdown = async () => {
    logger.info('Shutting down workers…');
    await Promise.all(workers.map((w) => w.close()));
    await scheduler.close();
    await redis.quit();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  console.error('Worker fatal error:', err);
  process.exit(1);
});
