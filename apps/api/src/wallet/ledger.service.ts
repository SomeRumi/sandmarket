import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma, LedgerEntryType, BalanceType } from '@prisma/client';
import { AppError, ErrorCode, Cents } from '@sandmarket/types';
import { randomUUID } from 'crypto';

export interface CreditParams {
  walletId: string;
  balanceType: BalanceType;
  amount: Cents;
  type: LedgerEntryType;
  description: string;
  referenceId?: string;
  referenceType?: string;
  idempotencyKey?: string;
  metadata?: Record<string, unknown>;
  tx?: Prisma.TransactionClient;
}

export interface DebitParams extends CreditParams {
  allowNegative?: boolean;
}

export interface TransferParams {
  fromWalletId: string;
  toWalletId: string;
  fromBalanceType: BalanceType;
  toBalanceType: BalanceType;
  amount: Cents;
  fromType: LedgerEntryType;
  toType: LedgerEntryType;
  description: string;
  referenceId?: string;
  referenceType?: string;
  idempotencyKey?: string;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class LedgerService {
  private readonly logger = new Logger(LedgerService.name);

  constructor(private readonly prisma: PrismaService) {}

  private getBalanceField(balanceType: BalanceType): string {
    const map: Record<BalanceType, string> = {
      AVAILABLE: 'availableBalance',
      PENDING: 'pendingBalance',
      HELD: 'heldBalance',
      FROZEN: 'frozenBalance',
    };
    return map[balanceType];
  }

  /**
   * Credit a wallet balance. Always safe — no negative check needed.
   * Uses optimistic locking (version field) and idempotency.
   */
  async credit(params: CreditParams) {
    const { walletId, balanceType, amount, type, description, referenceId, referenceType, idempotencyKey, metadata, tx } = params;

    if (amount <= 0) throw new AppError(ErrorCode.INVALID_INPUT, 'Credit amount must be positive.', 400);

    // Idempotency check
    if (idempotencyKey) {
      const existing = await this.prisma.ledgerEntry.findUnique({ where: { idempotencyKey } });
      if (existing) {
        this.logger.warn(`Duplicate ledger credit detected: ${idempotencyKey}`);
        return existing;
      }
    }

    const client = tx ?? this.prisma;
    const balanceField = this.getBalanceField(balanceType);

    // Atomic balance update with version bump
    const wallet = await (client as any).wallet.update({
      where: { id: walletId },
      data: {
        [balanceField]: { increment: amount },
        version: { increment: 1 },
        updatedAt: new Date(),
      },
    });

    const entry = await (client as any).ledgerEntry.create({
      data: {
        walletId,
        type,
        balanceType,
        amount,
        balanceBefore: wallet[balanceField] - amount,
        balanceAfter: wallet[balanceField],
        description,
        referenceId,
        referenceType,
        idempotencyKey: idempotencyKey ?? randomUUID(),
        metadata: jsonMetadata,
      },
    });

    return entry;
  }

  /**
   * Debit a wallet balance. Enforces non-negative by default.
   * Row-level lock via SELECT FOR UPDATE ensures concurrency safety.
   */
  async debit(params: DebitParams) {
    const { walletId, balanceType, amount, type, description, referenceId, referenceType, idempotencyKey, metadata, allowNegative = false, tx } = params;

    if (amount <= 0) throw new AppError(ErrorCode.INVALID_INPUT, 'Debit amount must be positive.', 400);

    // Idempotency check
    if (idempotencyKey) {
      const existing = await this.prisma.ledgerEntry.findUnique({ where: { idempotencyKey } });
      if (existing) {
        this.logger.warn(`Duplicate ledger debit detected: ${idempotencyKey}`);
        return existing;
      }
    }

    const execute = async (client: Prisma.TransactionClient) => {
      // Lock the wallet row to prevent concurrent balance modifications
      const [wallet] = await client.$queryRaw<any[]>`
        SELECT * FROM "Wallet" WHERE id = ${walletId} FOR UPDATE
      `;

      if (!wallet) throw new AppError(ErrorCode.NOT_FOUND, 'Wallet not found.', 404);

      const balanceField = this.getBalanceField(balanceType);
      const currentBalance = wallet[balanceField];

      if (!allowNegative && currentBalance < amount) {
        throw new AppError(
          ErrorCode.INSUFFICIENT_BALANCE,
          `Insufficient ${balanceType.toLowerCase()} balance. Available: ${currentBalance}, Required: ${amount}`,
          400,
          { available: currentBalance, required: amount },
        );
      }

      if (wallet.frozenBalance > 0 && balanceType === 'AVAILABLE') {
        throw new AppError(ErrorCode.WALLET_FROZEN, 'Wallet has frozen funds pending review.', 403);
      }

      await client.wallet.update({
        where: { id: walletId },
        data: {
          [balanceField]: { decrement: amount },
          version: { increment: 1 },
          updatedAt: new Date(),
        },
      });

      const jsonMetadata =
        metadata === undefined
          ? undefined
          : (JSON.parse(JSON.stringify(metadata)) as Prisma.InputJsonValue);

      return client.ledgerEntry.create({
        data: {
          walletId,
          type,
          balanceType,
          amount: -amount, // negative = debit
          balanceBefore: currentBalance,
          balanceAfter: currentBalance - amount,
          description,
          referenceId,
          referenceType,
          idempotencyKey: idempotencyKey ?? randomUUID(),
          metadata: jsonMetadata,
        },
      });
    };

    if (tx) return execute(tx);
    return this.prisma.$transaction(execute);
  }

  /**
   * Atomic transfer between two wallets (or same wallet, different balance types).
   * Both operations succeed or both roll back.
   */
  async transfer(params: TransferParams) {
    return this.prisma.$transaction(async (tx) => {
      const debitEntry = await this.debit({
        ...params,
        walletId: params.fromWalletId,
        balanceType: params.fromBalanceType,
        type: params.fromType,
        idempotencyKey: params.idempotencyKey ? `${params.idempotencyKey}:debit` : undefined,
        tx,
      });

      const creditEntry = await this.credit({
        ...params,
        walletId: params.toWalletId,
        balanceType: params.toBalanceType,
        type: params.toType,
        idempotencyKey: params.idempotencyKey ? `${params.idempotencyKey}:credit` : undefined,
        tx,
      });

      return { debitEntry, creditEntry };
    });
  }

  /**
   * Move funds from PENDING → AVAILABLE (settle a pending credit).
   */
  async settlePending(walletId: string, amount: Cents, referenceId: string, tx?: Prisma.TransactionClient) {
    const ikey = `settle:${referenceId}`;
    return this.transfer({
      fromWalletId: walletId,
      toWalletId: walletId,
      fromBalanceType: BalanceType.PENDING,
      toBalanceType: BalanceType.AVAILABLE,
      fromType: LedgerEntryType.RESERVE_RELEASE,
      toType: LedgerEntryType.RESERVE_RELEASE,
      amount,
      description: 'Settle pending to available',
      referenceId,
      referenceType: 'settlement',
      idempotencyKey: ikey,
    });
  }

  async getWalletLedger(walletId: string, page = 1, limit = 50) {
    const [entries, total] = await this.prisma.$transaction([
      this.prisma.ledgerEntry.findMany({
        where: { walletId },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.ledgerEntry.count({ where: { walletId } }),
    ]);
    return { entries, total };
  }
}
