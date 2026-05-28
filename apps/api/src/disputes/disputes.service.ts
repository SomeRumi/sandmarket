import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../common/services/audit-log.service';
import { AppError, ErrorCode } from '@sandmarket/types';
import { DisputeStatus, AuditAction, OrderStatus } from '@prisma/client';

@Injectable()
export class DisputesService {
  private readonly logger = new Logger(DisputesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
  ) {}

  async openDispute(userId: string, orderId: string, reason: string, description?: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new AppError(ErrorCode.ORDER_NOT_FOUND, 'Order not found.', 404);
    if (order.buyerId !== userId && order.sellerId !== userId) {
      throw new AppError(ErrorCode.FORBIDDEN, 'You are not party to this order.', 403);
    }
    const completedStatuses: OrderStatus[] = [OrderStatus.COMPLETED, OrderStatus.REFUNDED];
    if (completedStatuses.includes(order.status as OrderStatus)) {
      throw new AppError(ErrorCode.INVALID_INPUT, 'Cannot dispute a completed or refunded order.', 409);
    }
    const existing = await this.prisma.dispute.findFirst({
      where: { orderId, status: { in: [DisputeStatus.OPEN, DisputeStatus.UNDER_REVIEW] } },
    });
    if (existing) throw new AppError(ErrorCode.CONCURRENCY_CONFLICT, 'A dispute is already open for this order.', 409);

    const dispute = await this.prisma.$transaction(async (tx) => {
      const d = await tx.dispute.create({
        data: { orderId, openedById: userId, reason, description, status: DisputeStatus.OPEN },
      });
      await tx.order.update({ where: { id: orderId }, data: { status: OrderStatus.DISPUTED } });
      return d;
    });

    await this.auditLog.log({
      actorId: userId, targetId: orderId, targetType: 'order',
      action: AuditAction.DISPUTE_OPENED,
      metadata: { disputeId: dispute.id, reason },
    });
    this.logger.warn(`Dispute opened: ${dispute.id} for order ${orderId}`);
    return dispute;
  }

  async addEvidence(disputeId: string, userId: string, type: string, content?: string, url?: string) {
    const dispute = await this.prisma.dispute.findUnique({ where: { id: disputeId } });
    if (!dispute) throw new AppError(ErrorCode.NOT_FOUND, 'Dispute not found.', 404);
    const order = await this.prisma.order.findUnique({ where: { id: dispute.orderId } });
    if (!order || (order.buyerId !== userId && order.sellerId !== userId)) {
      throw new AppError(ErrorCode.FORBIDDEN, 'Access denied.', 403);
    }
    return this.prisma.disputeEvidence.create({
      data: { disputeId, uploadedBy: userId, type, content, url },
    });
  }

  async resolveDispute(disputeId: string, adminId: string, resolution: string) {
    const dispute = await this.prisma.dispute.findUnique({ where: { id: disputeId } });
    if (!dispute) throw new AppError(ErrorCode.NOT_FOUND, 'Dispute not found.', 404);

    await this.prisma.dispute.update({
      where: { id: disputeId },
      data: {
        status: DisputeStatus.RESOLVED, resolution,
        resolvedById: adminId, resolvedAt: new Date(),
      },
    });

    await this.auditLog.log({
      actorId: adminId, targetId: disputeId, targetType: 'dispute',
      action: AuditAction.DISPUTE_RESOLVED,
      metadata: { resolution },
    });
  }

  async getUserDisputes(userId: string, page = 1, limit = 20) {
    const [disputes, total] = await this.prisma.$transaction([
      this.prisma.dispute.findMany({
        where: { openedById: userId },
        include: { order: { include: { listing: { include: { item: true } } } }, evidence: true },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit, take: limit,
      }),
      this.prisma.dispute.count({ where: { openedById: userId } }),
    ]);
    return { disputes, total };
  }

  async getAllDisputes(status?: DisputeStatus, page = 1, limit = 20) {
    const where = status ? { status } : {};
    const [disputes, total] = await this.prisma.$transaction([
      this.prisma.dispute.findMany({
        where,
        include: {
          openedBy: { select: { id: true, username: true, avatarUrl: true } },
          order: { include: { listing: { include: { item: true } } } },
          evidence: true,
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit, take: limit,
      }),
      this.prisma.dispute.count({ where }),
    ]);
    return { disputes, total };
  }
}
