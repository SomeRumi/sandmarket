import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationType } from '@prisma/client';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async createNotification(userId: string, type: NotificationType, title: string, body: string, referenceId?: string, referenceType?: string) {
    return this.prisma.notification.create({
      data: { userId, type, title, body, referenceId, referenceType },
    });
  }

  async getUserNotifications(userId: string, page = 1, limit = 30) {
    const [notifications, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.notification.count({ where: { userId } }),
    ]);
    return { notifications, total };
  }

  async getUnreadCount(userId: string) {
    return this.prisma.notification.count({ where: { userId, read: false } });
  }

  async markRead(userId: string, notificationId: string) {
    return this.prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { read: true, readAt: new Date() },
    });
  }

  async markAllRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true, readAt: new Date() },
    });
  }

  // ── Event listeners ─────────────────────────────────────────────────────────

  @OnEvent('deposit.completed')
  async onDepositCompleted(payload: { userId: string; depositId: string; amount: number }) {
    await this.createNotification(
      payload.userId,
      NotificationType.DEPOSIT_COMPLETED,
      'Deposit completed',
      `Your deposit of $${(payload.amount / 100).toFixed(2)} has been credited to your wallet.`,
      payload.depositId,
      'deposit',
    );
  }

  @OnEvent('trade.completed')
  async onTradeCompleted(payload: { orderId: string }) {
    const order = await this.prisma.order.findUnique({
      where: { id: payload.orderId },
      include: { listing: { include: { item: true } } },
    });
    if (!order) return;

    await Promise.all([
      this.createNotification(
        order.buyerId, NotificationType.PURCHASE_COMPLETED,
        'Purchase completed!',
        `Your purchase of ${order.listing.item.name} is complete.`,
        payload.orderId, 'order',
      ),
      this.createNotification(
        order.sellerId, NotificationType.LISTING_SOLD,
        'Item sold!',
        `Your ${order.listing.item.name} sold for $${(order.priceUsd / 100).toFixed(2)}. Proceeds: $${(order.sellerProceeds / 100).toFixed(2)}.`,
        payload.orderId, 'order',
      ),
    ]);
  }

  @OnEvent('trade.failed')
  async onTradeFailed(payload: { orderId: string; reason: string }) {
    const order = await this.prisma.order.findUnique({ where: { id: payload.orderId } });
    if (!order) return;
    await this.createNotification(
      order.buyerId, NotificationType.TRADE_FAILED,
      'Trade failed — refunded',
      `The trade for your order failed. Your funds have been refunded.`,
      payload.orderId, 'order',
    );
  }

  @OnEvent('withdrawal.approved')
  async onWithdrawalApproved(payload: { userId: string; withdrawalId: string; amount: number }) {
    await this.createNotification(
      payload.userId, NotificationType.WITHDRAWAL_APPROVED,
      'Withdrawal approved',
      `Your withdrawal of $${(payload.amount / 100).toFixed(2)} has been approved and is being processed.`,
      payload.withdrawalId, 'withdrawal',
    );
  }

  @OnEvent('withdrawal.rejected')
  async onWithdrawalRejected(payload: { userId: string; withdrawalId: string; reason: string }) {
    await this.createNotification(
      payload.userId, NotificationType.WITHDRAWAL_REJECTED,
      'Withdrawal rejected',
      `Your withdrawal was rejected. Reason: ${payload.reason}. Funds have been returned to your wallet.`,
      payload.withdrawalId, 'withdrawal',
    );
  }
}
