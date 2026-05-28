import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OrderService } from '../orders/order.service';
import { TradeProvider } from './providers/trade-provider.abstract';
import { MockTradeProvider } from './providers/mock-trade.provider';
import { AppError, ErrorCode } from '@sandmarket/types';
import { TradeStatus, OrderStatus } from '@prisma/client';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Cron, CronExpression } from '@nestjs/schedule';

@Injectable()
export class TradeService {
  private readonly logger = new Logger(TradeService.name);
  private readonly provider: TradeProvider;

  constructor(
    private readonly prisma: PrismaService,
    private readonly orderService: OrderService,
    private readonly eventEmitter: EventEmitter2,
  ) {
    // Swap for real Steam/S&box provider when integration is available
    this.provider = new MockTradeProvider();
  }

  /**
   * Begin the trade process for a reserved order.
   * Creates a trade session and dispatches to provider.
   */
  async initiateTradeForOrder(orderId: string) {
    const order = await this.prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      include: {
        buyer: { include: { linkedAccounts: true } },
        seller: { include: { linkedAccounts: true } },
        listing: { include: { item: true } },
      },
    });

    if (order.status !== OrderStatus.RESERVED) {
      throw new AppError(ErrorCode.ORDER_FAILED, `Order must be RESERVED to initiate trade. Got: ${order.status}`, 409);
    }

    // Create or resume trade session
    let session = await this.prisma.tradeSession.findUnique({ where: { orderId } });
    if (!session) {
      session = await this.prisma.tradeSession.create({
        data: {
          orderId,
          status: TradeStatus.PENDING,
          provider: this.provider.name,
          expiresAt: new Date(Date.now() + 30 * 60 * 1000), // 30min window
        },
      });
    }

    const buyerSteamId = order.buyer.linkedAccounts.find((a: { provider: string; providerAccountId: string }) => a.provider === 'steam')?.providerAccountId;
    const sellerSteamId = order.seller.linkedAccounts.find((a: { provider: string; providerAccountId: string }) => a.provider === 'steam')?.providerAccountId;

    try {
      const result = await this.provider.initiateTrade({
        orderId,
        buyerSteamId,
        sellerSteamId,
        itemName: order.listing.item.name,
        metadata: { listingId: order.listingId, assetId: order.listing.ownershipId ?? undefined },
      });

      await this.prisma.$transaction([
        this.prisma.tradeSession.update({
          where: { id: session.id },
          data: { status: TradeStatus.IN_PROGRESS, providerRef: result.providerRef, attempts: { increment: 1 } },
        }),
        this.prisma.order.update({ where: { id: orderId }, data: { status: OrderStatus.TRANSFER_IN_PROGRESS } }),
        this.prisma.tradeEvent.create({ data: { tradeSessionId: session.id, type: 'initiated', metadata: result as any } }),
        this.prisma.orderEvent.create({ data: { orderId, type: 'transfer_started' } }),
      ]);

      this.logger.log(`Trade initiated for order ${orderId}: ${result.providerRef}`);
      return session;
    } catch (err: any) {
      await this.prisma.tradeSession.update({
        where: { id: session.id },
        data: { status: TradeStatus.FAILED, lastError: err.message, attempts: { increment: 1 } },
      });
      throw err;
    }
  }

  async confirmDelivery(orderId: string) {
    const session = await this.prisma.tradeSession.findUnique({ where: { orderId } });
    if (!session) throw new AppError(ErrorCode.NOT_FOUND, 'Trade session not found.', 404);

    await this.prisma.$transaction([
      this.prisma.tradeSession.update({
        where: { id: session.id },
        data: { status: TradeStatus.COMPLETED, completedAt: new Date() },
      }),
      this.prisma.order.update({ where: { id: orderId }, data: { status: OrderStatus.DELIVERED } }),
      this.prisma.tradeEvent.create({ data: { tradeSessionId: session.id, type: 'completed' } }),
    ]);

    // Settle financials
    await this.orderService.completeOrder(orderId);
    this.eventEmitter.emit('trade.completed', { orderId });
    this.logger.log(`Trade completed for order ${orderId}`);
  }

  async failTrade(orderId: string, reason: string) {
    const session = await this.prisma.tradeSession.findUnique({ where: { orderId } });

    await this.prisma.$transaction(async (tx) => {
      if (session) {
        await tx.tradeSession.update({
          where: { id: session.id },
          data: { status: TradeStatus.FAILED, lastError: reason, failedAt: new Date() },
        });
        await tx.tradeEvent.create({ data: { tradeSessionId: session.id, type: 'failed', note: reason } });
      }
    });

    await this.orderService.refundOrder(orderId, reason);
    this.eventEmitter.emit('trade.failed', { orderId, reason });
    this.logger.warn(`Trade failed for order ${orderId}: ${reason}`);
  }

  /**
   * Poll in-progress trades and handle completed/failed ones.
   * Runs every 30 seconds.
   */
  @Cron(CronExpression.EVERY_30_SECONDS)
  async pollInProgressTrades() {
    const sessions = await this.prisma.tradeSession.findMany({
      where: { status: TradeStatus.IN_PROGRESS, providerRef: { not: null } },
      take: 50,
    });

    for (const session of sessions) {
      try {
        const status = await this.provider.checkTradeStatus(session.providerRef!);
        if (status.status === 'completed') {
          await this.confirmDelivery(session.orderId);
        } else if (status.status === 'failed') {
          await this.failTrade(session.orderId, status.message ?? 'Provider reported failure');
        }
      } catch (err: any) {
        this.logger.error(`Poll failed for session ${session.id}: ${err.message}`);
      }
    }

    // Expire stale sessions
    const stale = await this.prisma.tradeSession.findMany({
      where: {
        status: { in: [TradeStatus.PENDING, TradeStatus.IN_PROGRESS] },
        expiresAt: { lt: new Date() },
      },
    });
    for (const s of stale) {
      await this.failTrade(s.orderId, 'Trade session expired');
    }
  }

  async getTradeSession(orderId: string) {
    return this.prisma.tradeSession.findUnique({
      where: { orderId },
      include: { events: { orderBy: { createdAt: 'asc' } } },
    });
  }
}
