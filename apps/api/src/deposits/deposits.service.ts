import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerService } from '../wallet/ledger.service';
import { AuditLogService } from '../common/services/audit-log.service';
import { PaymentProvider } from './providers/payment-provider.abstract';
import { StripePaymentProvider } from './providers/stripe.provider';
import { MockPaymentProvider } from './providers/mock.provider';
import { AppError, ErrorCode } from '@sandmarket/types';
import { DepositStatus, LedgerEntryType, BalanceType, AuditAction } from '@prisma/client';
import { randomUUID } from 'crypto';
import { EventEmitter2 } from '@nestjs/event-emitter';

@Injectable()
export class DepositsService {
  private readonly logger = new Logger(DepositsService.name);
  private readonly provider: PaymentProvider;

  private readonly MIN_DEPOSIT = parseInt(process.env.MIN_DEPOSIT_USD_CENTS || '500');
  private readonly MAX_DEPOSIT = parseInt(process.env.MAX_DEPOSIT_USD_CENTS || '500000');

  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly auditLog: AuditLogService,
    private readonly eventEmitter: EventEmitter2,
  ) {
    this.provider = process.env.NODE_ENV === 'production'
      ? new StripePaymentProvider()
      : (process.env.STRIPE_SECRET_KEY?.startsWith('sk_') ? new StripePaymentProvider() : new MockPaymentProvider());
  }

  getPublishableKey() {
    return this.provider.getPublishableKey();
  }

  async createDepositIntent(userId: string, amountCents: number, ipAddress?: string, country?: string) {
    // Feature flag check
    const depositsEnabled = await this.prisma.featureFlag.findUnique({ where: { key: 'deposits_enabled' } });
    if (depositsEnabled && !depositsEnabled.value) {
      throw new AppError(ErrorCode.FEATURE_DISABLED, 'Deposits are currently disabled.', 403);
    }

    // Amount bounds
    if (amountCents < this.MIN_DEPOSIT) {
      throw new AppError(ErrorCode.INVALID_INPUT, `Minimum deposit is $${this.MIN_DEPOSIT / 100}.`, 400);
    }
    if (amountCents > this.MAX_DEPOSIT) {
      throw new AppError(ErrorCode.DEPOSIT_LIMIT_EXCEEDED, `Maximum single deposit is $${this.MAX_DEPOSIT / 100}.`, 400);
    }

    // Daily limit check (basic AML signal)
    const oneDayAgo = new Date(Date.now() - 86400000);
    const dailyTotal = await this.prisma.deposit.aggregate({
      where: { userId, status: { in: [DepositStatus.COMPLETED, DepositStatus.PROCESSING] }, createdAt: { gte: oneDayAgo } },
      _sum: { amount: true },
    });
    const dailySum = (dailyTotal._sum.amount ?? 0) + amountCents;
    if (dailySum > 1000000) { // $10,000/day soft limit for AML
      this.logger.warn(`Large deposit attempt by ${userId}: $${dailySum / 100} in 24h`);
    }

    const idempotencyKey = randomUUID();
    const deposit = await this.prisma.deposit.create({
      data: {
        userId,
        amount: amountCents,
        currency: 'USD',
        status: DepositStatus.PENDING,
        provider: this.provider.name,
        idempotencyKey,
        ipAddress,
        country,
      },
    });

    const intent = await this.provider.createPaymentIntent({
      amount: amountCents,
      currency: 'USD',
      userId,
      depositId: deposit.id,
      idempotencyKey,
    });

    await this.prisma.deposit.update({
      where: { id: deposit.id },
      data: { providerIntentId: intent.intentId, status: DepositStatus.PROCESSING },
    });

    return { deposit, clientSecret: intent.clientSecret, publishableKey: this.provider.getPublishableKey() };
  }

  /**
   * Handle incoming webhook from payment provider.
   * Idempotent — safe to call multiple times with same event.
   */
  async handleWebhook(payload: Buffer, signature: string) {
    const event = await this.provider.verifyWebhook(payload, signature);

    // Deduplicate
    const existing = await this.prisma.depositWebhookEvent.findUnique({
      where: { providerEventId: event.id },
    });
    if (existing?.processed) {
      this.logger.warn(`Duplicate webhook: ${event.id}`);
      return { duplicate: true };
    }

    // Upsert the raw event
    await this.prisma.depositWebhookEvent.upsert({
      where: { providerEventId: event.id },
      create: {
        provider: this.provider.name,
        eventType: event.type,
        providerEventId: event.id,
        payload: event as any,
      },
      update: {},
    });

    if (event.type === 'payment_intent.succeeded' && event.intentId) {
      await this.settleDeposit(event.intentId, event.id);
    } else if (event.type === 'payment_intent.payment_failed' && event.intentId) {
      await this.failDeposit(event.intentId, event.id);
    }

    return { processed: true };
  }

  private async settleDeposit(intentId: string, webhookEventId: string) {
    const deposit = await this.prisma.deposit.findUnique({ where: { providerIntentId: intentId } });
    if (!deposit) {
      this.logger.warn(`No deposit found for intent ${intentId}`);
      return;
    }
    if (deposit.status === DepositStatus.COMPLETED) return; // already settled

    const wallet = await this.prisma.wallet.findUniqueOrThrow({ where: { userId: deposit.userId } });

    await this.prisma.$transaction(async (tx) => {
      // Credit wallet
      await tx.wallet.update({
        where: { id: wallet.id },
        data: {
          availableBalance: { increment: deposit.amount },
          totalDeposited: { increment: deposit.amount },
        },
      });
      await tx.ledgerEntry.create({
        data: {
          walletId: wallet.id,
          type: LedgerEntryType.DEPOSIT,
          balanceType: BalanceType.AVAILABLE,
          amount: deposit.amount,
          balanceBefore: wallet.availableBalance,
          balanceAfter: wallet.availableBalance + deposit.amount,
          description: `Deposit via ${this.provider.name}`,
          referenceId: deposit.id,
          referenceType: 'deposit',
          idempotencyKey: `deposit:${deposit.id}:settle`,
        },
      });

      await tx.deposit.update({
        where: { id: deposit.id },
        data: { status: DepositStatus.COMPLETED, completedAt: new Date() },
      });

      await tx.depositWebhookEvent.updateMany({
        where: { providerEventId: webhookEventId },
        data: { processed: true, processedAt: new Date(), depositId: deposit.id },
      });
    });

    await this.auditLog.log({
      targetId: deposit.userId,
      targetType: 'user',
      action: AuditAction.DEPOSIT_COMPLETED,
      metadata: { depositId: deposit.id, amount: deposit.amount },
    });

    this.eventEmitter.emit('deposit.completed', { userId: deposit.userId, depositId: deposit.id, amount: deposit.amount });
    this.logger.log(`Deposit settled: ${deposit.id} for user ${deposit.userId}, amount: ${deposit.amount}¢`);
  }

  private async failDeposit(intentId: string, webhookEventId: string) {
    const deposit = await this.prisma.deposit.findUnique({ where: { providerIntentId: intentId } });
    if (!deposit || deposit.status === DepositStatus.FAILED) return;

    await this.prisma.$transaction([
      this.prisma.deposit.update({
        where: { id: deposit.id },
        data: { status: DepositStatus.FAILED, failureReason: 'Payment failed' },
      }),
      this.prisma.depositWebhookEvent.updateMany({
        where: { providerEventId: webhookEventId },
        data: { processed: true, processedAt: new Date(), depositId: deposit.id },
      }),
    ]);
    this.logger.warn(`Deposit failed: ${deposit.id}`);
  }

  async getUserDeposits(userId: string, page = 1, limit = 20) {
    const [deposits, total] = await this.prisma.$transaction([
      this.prisma.deposit.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: { id: true, amount: true, currency: true, status: true, provider: true, createdAt: true, completedAt: true },
      }),
      this.prisma.deposit.count({ where: { userId } }),
    ]);
    return { deposits, total };
  }
}
