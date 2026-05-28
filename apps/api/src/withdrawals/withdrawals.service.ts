import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerService } from '../wallet/ledger.service';
import { WalletService } from '../wallet/wallet.service';
import { AuditLogService } from '../common/services/audit-log.service';
import { AppError, ErrorCode } from '@sandmarket/types';
import { WithdrawalStatus, LedgerEntryType, BalanceType, AuditAction } from '@prisma/client';
import { randomUUID } from 'crypto';
import { EventEmitter2 } from '@nestjs/event-emitter';

const MIN_WITHDRAWAL = parseInt(process.env.MIN_WITHDRAWAL_USD_CENTS || '1000');
const MAX_WITHDRAWAL = parseInt(process.env.MAX_WITHDRAWAL_USD_CENTS || '200000');

@Injectable()
export class WithdrawalsService {
  private readonly logger = new Logger(WithdrawalsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly walletService: WalletService,
    private readonly auditLog: AuditLogService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async requestWithdrawal(userId: string, amountCents: number, payoutMethod: string, payoutDetails: Record<string, string>) {
    // Feature flag
    const flag = await this.prisma.featureFlag.findUnique({ where: { key: 'withdrawals_enabled' } });
    if (flag && !flag.value) throw new AppError(ErrorCode.FEATURE_DISABLED, 'Withdrawals are temporarily disabled.', 403);

    if (amountCents < MIN_WITHDRAWAL) throw new AppError(ErrorCode.INVALID_INPUT, `Minimum withdrawal is $${MIN_WITHDRAWAL / 100}.`, 400);
    if (amountCents > MAX_WITHDRAWAL) throw new AppError(ErrorCode.WITHDRAWAL_LIMIT_EXCEEDED, `Maximum single withdrawal is $${MAX_WITHDRAWAL / 100}.`, 400);

    const wallet = await this.walletService.getWallet(userId);
    if (wallet.availableBalance < amountCents) {
      throw new AppError(ErrorCode.INSUFFICIENT_BALANCE, 'Insufficient available balance.', 400);
    }

    // Pending withdrawal check — prevent double-withdrawal
    const pendingCount = await this.prisma.withdrawal.count({
      where: { userId, status: { in: [WithdrawalStatus.PENDING, WithdrawalStatus.UNDER_REVIEW, WithdrawalStatus.APPROVED] } },
    });
    if (pendingCount >= 2) {
      throw new AppError(ErrorCode.WITHDRAWAL_UNDER_REVIEW, 'You have too many pending withdrawals. Please wait for them to process.', 409);
    }

    const idempotencyKey = randomUUID();

    return this.prisma.$transaction(async (tx) => {
      // Debit available balance immediately (held in escrow until paid)
      const walletRow = await tx.wallet.findUniqueOrThrow({ where: { userId } });
      await tx.wallet.update({
        where: { id: walletRow.id },
        data: {
          availableBalance: { decrement: amountCents },
          heldBalance: { increment: amountCents },
        },
      });
      await tx.ledgerEntry.create({
        data: {
          walletId: walletRow.id,
          type: LedgerEntryType.WITHDRAWAL,
          balanceType: BalanceType.AVAILABLE,
          amount: -amountCents,
          balanceBefore: walletRow.availableBalance,
          balanceAfter: walletRow.availableBalance - amountCents,
          description: 'Withdrawal request — funds held',
          referenceType: 'withdrawal',
          idempotencyKey: `${idempotencyKey}:hold`,
        },
      });

      const withdrawal = await tx.withdrawal.create({
        data: {
          userId,
          amount: amountCents,
          currency: 'USD',
          status: WithdrawalStatus.UNDER_REVIEW,
          payoutMethod,
          payoutDetails: payoutDetails as any, // store encrypted in production
          idempotencyKey,
        },
      });

      return withdrawal;
    });
  }

  async approveWithdrawal(withdrawalId: string, adminId: string) {
    const w = await this.prisma.withdrawal.findUniqueOrThrow({ where: { id: withdrawalId } });
    if (w.status !== WithdrawalStatus.UNDER_REVIEW && w.status !== WithdrawalStatus.PENDING) {
      throw new AppError(ErrorCode.INVALID_INPUT, `Cannot approve withdrawal in state ${w.status}`, 409);
    }

    await this.prisma.withdrawal.update({
      where: { id: withdrawalId },
      data: { status: WithdrawalStatus.APPROVED, reviewedBy: adminId, reviewedAt: new Date() },
    });

    await this.auditLog.log({
      actorId: adminId, targetId: w.userId, targetType: 'user',
      action: AuditAction.WITHDRAWAL_APPROVED,
      metadata: { withdrawalId, amount: w.amount },
    });

    this.eventEmitter.emit('withdrawal.approved', { userId: w.userId, withdrawalId, amount: w.amount });
    this.logger.log(`Withdrawal ${withdrawalId} approved by ${adminId}`);
  }

  async rejectWithdrawal(withdrawalId: string, adminId: string, reason: string) {
    const w = await this.prisma.withdrawal.findUniqueOrThrow({ where: { id: withdrawalId } });

    await this.prisma.$transaction(async (tx) => {
      // Return funds from held to available
      const walletRow = await tx.wallet.findUniqueOrThrow({ where: { userId: w.userId } });
      await tx.wallet.update({
        where: { id: walletRow.id },
        data: { heldBalance: { decrement: w.amount }, availableBalance: { increment: w.amount } },
      });
      await tx.ledgerEntry.create({
        data: {
          walletId: walletRow.id,
          type: LedgerEntryType.REFUND,
          balanceType: BalanceType.HELD,
          amount: w.amount,
          balanceBefore: walletRow.heldBalance,
          balanceAfter: walletRow.heldBalance - w.amount,
          description: `Withdrawal rejected — funds returned. Reason: ${reason}`,
          referenceId: withdrawalId,
          referenceType: 'withdrawal',
          idempotencyKey: `${withdrawalId}:rejection`,
        },
      });
      await tx.withdrawal.update({
        where: { id: withdrawalId },
        data: { status: WithdrawalStatus.REJECTED, reviewedBy: adminId, reviewedAt: new Date(), rejectionReason: reason },
      });
    });

    await this.auditLog.log({
      actorId: adminId, targetId: w.userId, targetType: 'user',
      action: AuditAction.WITHDRAWAL_REJECTED,
      metadata: { withdrawalId, reason },
    });

    this.eventEmitter.emit('withdrawal.rejected', { userId: w.userId, withdrawalId, reason });
  }

  async markPaid(withdrawalId: string, adminId: string, providerRef?: string) {
    const w = await this.prisma.withdrawal.findUniqueOrThrow({ where: { id: withdrawalId } });
    if (w.status !== WithdrawalStatus.APPROVED) throw new AppError(ErrorCode.INVALID_INPUT, 'Withdrawal must be approved first.', 409);

    await this.prisma.$transaction(async (tx) => {
      const walletRow = await tx.wallet.findUniqueOrThrow({ where: { userId: w.userId } });
      await tx.wallet.update({
        where: { id: walletRow.id },
        data: { heldBalance: { decrement: w.amount }, totalWithdrawn: { increment: w.amount } },
      });
      await tx.ledgerEntry.create({
        data: {
          walletId: walletRow.id,
          type: LedgerEntryType.WITHDRAWAL,
          balanceType: BalanceType.HELD,
          amount: -w.amount,
          balanceBefore: walletRow.heldBalance,
          balanceAfter: walletRow.heldBalance - w.amount,
          description: `Withdrawal paid out`,
          referenceId: withdrawalId,
          referenceType: 'withdrawal',
          idempotencyKey: `${withdrawalId}:paid`,
        },
      });
      await tx.withdrawal.update({
        where: { id: withdrawalId },
        data: { status: WithdrawalStatus.PAID, processedAt: new Date(), providerPayoutId: providerRef },
      });
    });
  }

  async getUserWithdrawals(userId: string, page = 1, limit = 20) {
    const [withdrawals, total] = await this.prisma.$transaction([
      this.prisma.withdrawal.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: { id: true, amount: true, currency: true, status: true, createdAt: true, processedAt: true, rejectionReason: true, payoutMethod: true },
      }),
      this.prisma.withdrawal.count({ where: { userId } }),
    ]);
    return { withdrawals, total };
  }
}
