import { Queue, QueueScheduler } from 'bullmq';
import type IORedis from 'ioredis';
import { createLogger } from './lib/logger';

const logger = createLogger('worker:scheduler');

const SCHEDULES = [
  {
    queue: 'listing-expiry',
    jobId: 'listing-expiry-cron',
    every: 5 * 60 * 1000, // every 5 minutes
    data: { type: 'expiry' },
  },
  {
    queue: 'trade-poller',
    jobId: 'trade-poll-cron',
    every: 30 * 1000, // every 30 seconds
    data: { type: 'poll' },
  },
  {
    queue: 'reconciliation',
    jobId: 'reconciliation-daily',
    every: 24 * 60 * 60 * 1000, // every 24 hours
    data: { type: 'daily' },
  },
  {
    queue: 'price-snapshot',
    jobId: 'price-snapshot-hourly',
    every: 60 * 60 * 1000, // every hour
    data: { type: 'snapshot' },
  },
];

export async function startScheduler(connection: IORedis) {
  const queues: Queue[] = [];

  for (const schedule of SCHEDULES) {
    const queue = new Queue(schedule.queue, { connection });
    await queue.upsertJobScheduler(
      schedule.jobId,
      { every: schedule.every },
      { name: schedule.jobId, data: schedule.data },
    );
    queues.push(queue);
    logger.info({ queue: schedule.queue, every: `${schedule.every}ms` }, 'Job scheduled');
  }

  return {
    close: async () => {
      await Promise.all(queues.map((q) => q.close()));
    },
  };
}
