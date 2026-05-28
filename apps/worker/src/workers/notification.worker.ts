import { Worker } from 'bullmq';
import type IORedis from 'ioredis';
import { prisma } from '../lib/prisma';
import { createLogger } from '../lib/logger';

const QUEUE_NAME = 'notifications';
const logger = createLogger('worker:notifications');

interface NotificationJob {
  userId: string;
  type: string;
  title: string;
  body: string;
  referenceId?: string;
  referenceType?: string;
  sendEmail?: boolean;
}

export function startNotificationWorker(connection: IORedis) {
  const worker = new Worker<NotificationJob>(
    QUEUE_NAME,
    async (job) => {
      const { userId, type, title, body, referenceId, referenceType, sendEmail } = job.data;

      // Create in-app notification
      await prisma.notification.create({
        data: {
          userId,
          type: type as any,
          title,
          body,
          referenceId,
          referenceType,
        },
      });

      // Send email if requested and user has email notifications enabled
      if (sendEmail) {
        const profile = await prisma.userProfile.findUnique({ where: { userId } });
        const user = await prisma.user.findUnique({ where: { id: userId } });

        if (profile?.notifEmail && user?.email) {
          // Email provider integration point
          // In production: call SendGrid/Postmark here
          logger.info({ userId, type, email: user.email }, 'Would send email notification');
        }
      }

      logger.debug({ userId, type }, 'Notification delivered');
    },
    { connection, concurrency: 10 },
  );

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err }, 'Notification job failed');
  });

  logger.info('Notification worker started');
  return worker;
}
