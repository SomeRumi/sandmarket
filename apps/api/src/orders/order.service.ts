import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WalletService } from '../wallet/wallet.service';
import { LedgerService } from '../wallet/ledger.service';
import { AuditLogService } from '../common/services/audit-log.service';
import { AppError, ErrorCode } from '@sandmarket/types';
import { OrderStatus, ListingStatus, LedgerEntryType, BalanceType, AuditAction } from '@prisma/client';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { randomUUID } from 'crypto';

@Injectable()
export class OrderService {
  private readonly logger = new Logger(OrderService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly walletService: WalletService,
    private readonly ledger: LedgerService,
    private readonly auditLog: AuditLogService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /**
   * Create an order — atomic, concurrency-safe buy flow.
   *
   * Steps:
   * 1. Verify listing is ACTIVE (with row lock)
   * 2. Check buyer has sufficient available balance
   * 3. Reserve listing → RESERVED
   * 4. Debit buyer available balance
   * 5. Create order in RESERVED state
   * 6. Emit event for trade engine to begin item transfer
   */
  async createOrder(buyerId: string, listingId: string, idempotencyKey?: string) {
    const ikey = idempotencyKey ?? randomUUID();

    // Idempotency: return existing order if already created
    const existing = await this.prisma.order.findUnique({ where: { idempotencyKey: ikey } });
    if (existing) return existing;

    return this.prisma.$transaction(async (tx) => {
      // Lock the listing row to prevent double-purchase
      const [listing] = await tx.$queryRaw<any[]>`
        SELECT l.*, w.id as "walletId", w."availableBalance"
        FROM "Listing" l
        JOIN "Wallet" w ON w."userId" = ${buyerId}
        WHERE l.id = ${listingId}
        FOR UPDATE OF l
      `;

      if (!listing) {
        throw new AppError(ErrorCode.LISTING_NOT_FOUND, 'Listing not found.', 404);
      }
      if (listing.status !== ListingStatus.ACTIVE) {
        throw new AppError(ErrorCode.LISTING_NOT_ACTIVE, `Listing is not available (${listing.status}).`, 409);
      }
      if (listing.sellerId === buyerId) {
        throw new AppError(ErrorCode.LISTING_SELF_PURCHASE, 'You cannot buy your own listing.', 400);
      }

      // Check balance
      const buyerWallet = await tx.wallet.findUniqueOrThrow({ where: { userId: buyerId } });
      if (buyerWallet.availableBalance < listing.priceUsd) {
        throw new AppError(
          ErrorCode.INSUFFICIENT_BALANCE,
          `Insufficient balance. Available: ${buyerWallet.availableBalance}, Required: ${listing.priceUsd}`,
          400,
        );
      }

      // Calculate fee (server-side, canonical)
      const { platformFee, sellerProceeds } = this.walletService.calculateFee(listing.priceUsd, listing.platformFeeRate);

      // Reserve listing
      await tx.listing.update({
        where: { id: listingId },
        data: { status: ListingStatus.RESERVED },
      });
      await tx.listingEvent.create({
        data: { listingId, type: 'reserved', actorId: buyerId },
      });

      // Debit buyer
      await tx.wallet.update({
        where: { id: buyerWallet.id },
        data: { availableBalance: { decrement: listing.priceUsd } },
      });
      await tx.ledgerEntry.create({
        data: {
          walletId: buyerWallet.id,
          type: LedgerEntryType.PURCHASE,
          balanceType: BalanceType.AVAILABLE,
          amount: -listing.priceUsd,
          balanceBefore: buyerWallet.availableBalance,
          balanceAfter: buyerWallet.availableBalance - listing.priceUsd,
          description: `Purchase: ${listing.id}`,
          referenceId: ikey,
          referenceType: 'order',
          idempotencyKey: `${ikey}:buyer_debit`,
        },
      });

      // Create order
      const order = await tx.order.create({
        data: {
          listingId,
          buyerId,
          sellerId: listing.sellerId,
          itemId: listing.itemId,
          status: OrderStatus.RESERVED,
          priceUsd: listing.priceUsd,
          platformFeeRate: listing.platformFeeRate,
          platformFee,
          sellerProceeds,
          idempotencyKey: ikey,
        },
      });

      await tx.orderEvent.create({
        data: { orderId: order.id, type: 'reserved', actorId: buyerId },
      });

      return order;
    }, {
      isolationLevel: 'Serializable',
      timeout: 10000,
    });
  }

  /**
   * Complete order — called by trade engine after item delivery confirmed.
   * Releases seller proceeds and platform fee from escrow.
   */
  async completeOrder(orderId: string, actorId?: string) {
    const order = await this.prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { listing: true },
    });

    if (order.status !== OrderStatus.AWAITING_ITEM_TRANSFER &&
        order.status !== OrderStatus.TRANSFER_IN_PROGRESS &&
        order.status !== OrderStatus.DELIVERED) {
      throw new AppError(ErrorCode.ORDER_ALREADY_COMPLETED, `Order already in state: ${order.status}`, 409);
    }

    return this.prisma.$transaction(async (tx) => {
      // Get seller wallet
      const sellerWallet = await tx.wallet.findUniqueOrThrow({ where: { userId: order.sellerId } });
      const platformWallet = await tx.wallet.findFirst({
        where: { user: { username: 'platform' } },
      });

      // Credit seller proceeds
      await tx.wallet.update({
        where: { id: sellerWallet.id },
        data: {
          availableBalance: { increment: order.sellerProceeds },
          totalDeposited: { increment: 0 },
        },
      });
      await tx.ledgerEntry.create({
        data: {
          walletId: sellerWallet.id,
          type: LedgerEntryType.SALE_PROCEEDS,
          balanceType: BalanceType.AVAILABLE,
          amount: order.sellerProceeds,
          balanceBefore: sellerWallet.availableBalance,
          balanceAfter: sellerWallet.availableBalance + order.sellerProceeds,
          description: `Sale proceeds: order ${orderId}`,
          referenceId: orderId,
          referenceType: 'order',
          idempotencyKey: `${orderId}:seller_credit`,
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
            type: LedgerEntryType.PLATFORM_FEE,
            balanceType: BalanceType.AVAILABLE,
            amount: order.platformFee,
            balanceBefore: platformWallet.availableBalance,
            balanceAfter: platformWallet.availableBalance + order.platformFee,
            description: `Platform fee: order ${orderId}`,
            referenceId: orderId,
            referenceType: 'order',
            idempotencyKey: `${orderId}:platform_fee`,
          },
        });
      }

      // Update order + listing
      await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.COMPLETED, completedAt: new Date() },
      });
      await tx.listing.update({
        where: { id: order.listingId },
        data: { status: ListingStatus.SOLD, soldAt: new Date() },
      });

      // Record sale
      await tx.saleRecord.create({
        data: {
          itemId: order.itemId,
          orderId,
          price: order.priceUsd,
          platformFee: order.platformFee,
          sellerProceeds: order.sellerProceeds,
        },
      }).catch(() => {}); // ignore duplicate

      await tx.orderEvent.create({
        data: { orderId, type: 'completed', actorId },
      });

      // Update seller/buyer totals
      await tx.user.update({ where: { id: order.sellerId }, data: { totalSales: { increment: 1 } } });
      await tx.user.update({ where: { id: order.buyerId }, data: { totalPurchases: { increment: 1 } } });

      return tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: { listing: { include: { item: true } }, buyer: true, seller: true },
      });
    });
  }

  /**
   * Refund order — reversal path. Credits buyer back, unlists item.
   */
  async refundOrder(orderId: string, reason: string, actorId?: string) {
    const order = await this.prisma.order.findUniqueOrThrow({ where: { id: orderId } });

    const refundable: OrderStatus[] = [
      OrderStatus.RESERVED,
      OrderStatus.AWAITING_ITEM_TRANSFER,
      OrderStatus.TRANSFER_IN_PROGRESS,
      OrderStatus.FAILED,
    ];
    if (!refundable.includes(order.status)) {
      throw new AppError(ErrorCode.ORDER_ALREADY_COMPLETED, `Order cannot be refunded in state: ${order.status}`, 409);
    }

    return this.prisma.$transaction(async (tx) => {
      const buyerWallet = await tx.wallet.findUniqueOrThrow({ where: { userId: order.buyerId } });

      // Refund buyer
      await tx.wallet.update({
        where: { id: buyerWallet.id },
        data: { availableBalance: { increment: order.priceUsd } },
      });
      await tx.ledgerEntry.create({
        data: {
          walletId: buyerWallet.id,
          type: LedgerEntryType.REFUND,
          balanceType: BalanceType.AVAILABLE,
          amount: order.priceUsd,
          balanceBefore: buyerWallet.availableBalance,
          balanceAfter: buyerWallet.availableBalance + order.priceUsd,
          description: `Refund: order ${orderId}. Reason: ${reason}`,
          referenceId: orderId,
          referenceType: 'order',
          idempotencyKey: `${orderId}:refund`,
        },
      });

      // Restore listing to ACTIVE
      await tx.listing.update({
        where: { id: order.listingId },
        data: { status: ListingStatus.ACTIVE },
      });

      await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.REFUNDED, refundedAt: new Date(), failureReason: reason },
      });

      await tx.orderEvent.create({
        data: { orderId, type: 'refunded', actorId, note: reason },
      });

      this.logger.warn(`Order ${orderId} refunded. Reason: ${reason}. Actor: ${actorId}`);
    });
  }

  async failOrder(orderId: string, reason: string) {
    await this.prisma.order.update({
      where: { id: orderId },
      data: { status: OrderStatus.FAILED, failedAt: new Date(), failureReason: reason },
    });
    await this.prisma.orderEvent.create({
      data: { orderId, type: 'failed', note: reason },
    });
  }

  async getOrderById(id: string, userId?: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        listing: { include: { item: true } },
        buyer: { select: { id: true, username: true, avatarUrl: true } },
        seller: { select: { id: true, username: true, avatarUrl: true } },
        tradeSession: true,
        disputes: true,
      },
    });
    if (!order) throw new AppError(ErrorCode.ORDER_NOT_FOUND, 'Order not found.', 404);
    if (userId && order.buyerId !== userId && order.sellerId !== userId) {
      throw new AppError(ErrorCode.FORBIDDEN, 'Access denied.', 403);
    }
    return order;
  }

  async getUserOrders(userId: string, role: 'buyer' | 'seller', page: number, limit: number) {
    const where = role === 'buyer' ? { buyerId: userId } : { sellerId: userId };
    const [orders, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        include: {
          listing: { include: { item: true } },
          buyer: { select: { id: true, username: true, avatarUrl: true } },
          seller: { select: { id: true, username: true, avatarUrl: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.order.count({ where }),
    ]);
    return { orders, total };
  }
}
