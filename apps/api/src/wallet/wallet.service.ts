import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerService } from './ledger.service';
import { AppError, ErrorCode, Cents, FeeBreakdown } from '@sandmarket/types';
import { LedgerEntryType, BalanceType } from '@prisma/client';

@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name);

  /** Platform fee rate — read from DB settings, default 2% */
  private platformFeeRate = parseFloat(process.env.PLATFORM_FEE_RATE || '0.02');

  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
  ) {}

  async getWallet(userId: string) {
    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) throw new AppError(ErrorCode.NOT_FOUND, 'Wallet not found.', 404);
    return wallet;
  }

  async getWalletById(walletId: string) {
    return this.prisma.wallet.findUniqueOrThrow({ where: { id: walletId } });
  }

  /**
   * Calculate the fee breakdown for a given listing price.
   * This is the canonical, server-side fee calculation — never trust the client.
   */
  calculateFee(priceUsd: Cents, feeRate?: number): FeeBreakdown {
    const rate = feeRate ?? this.platformFeeRate;
    const platformFee = Math.round(priceUsd * rate);
    const sellerProceeds = priceUsd - platformFee;
    return {
      subtotal: priceUsd,
      platformFee,
      platformFeeRate: rate,
      sellerProceeds,
    };
  }

  async getLedgerHistory(userId: string, page = 1, limit = 50) {
    const wallet = await this.getWallet(userId);
    return this.ledger.getWalletLedger(wallet.id, page, limit);
  }

  async freezeWallet(userId: string, amount: Cents, reason: string, actorId: string) {
    const wallet = await this.getWallet(userId);
    await this.prisma.$transaction(async (tx) => {
      // Move available → frozen
      await tx.wallet.update({
        where: { id: wallet.id },
        data: {
          availableBalance: { decrement: amount },
          frozenBalance: { increment: amount },
        },
      });
      await tx.ledgerEntry.create({
        data: {
          walletId: wallet.id,
          type: LedgerEntryType.ADJUSTMENT,
          balanceType: BalanceType.FROZEN,
          amount,
          balanceBefore: wallet.frozenBalance,
          balanceAfter: wallet.frozenBalance + amount,
          description: `Admin freeze: ${reason}`,
          referenceId: actorId,
          referenceType: 'admin_action',
        },
      });
    });
    this.logger.warn(`Wallet frozen for user ${userId}: ${amount} cents. Actor: ${actorId}`);
  }

  async adminAdjustBalance(
    userId: string,
    amount: Cents,
    reason: string,
    actorId: string,
  ) {
    const wallet = await this.getWallet(userId);
    const type = amount > 0 ? LedgerEntryType.ADJUSTMENT : LedgerEntryType.ADJUSTMENT;

    if (amount > 0) {
      await this.ledger.credit({
        walletId: wallet.id,
        balanceType: BalanceType.AVAILABLE,
        amount: Math.abs(amount),
        type,
        description: `Admin adjustment: ${reason}`,
        referenceId: actorId,
        referenceType: 'admin_adjustment',
      });
    } else {
      await this.ledger.debit({
        walletId: wallet.id,
        balanceType: BalanceType.AVAILABLE,
        amount: Math.abs(amount),
        type,
        description: `Admin adjustment: ${reason}`,
        referenceId: actorId,
        referenceType: 'admin_adjustment',
      });
    }
  }

  async getPlatformFeeWallet() {
    // The platform has a special internal user/wallet for fee collection
    const platform = await this.prisma.user.findFirst({ where: { username: 'platform' } });
    if (!platform) throw new Error('Platform user not configured');
    return this.getWallet(platform.id);
  }

  async getTransactionStats(userId: string) {
    const wallet = await this.getWallet(userId);
    const [totalBought, totalSold, totalFees] = await Promise.all([
      this.prisma.ledgerEntry.aggregate({
        where: { walletId: wallet.id, type: LedgerEntryType.PURCHASE, amount: { lt: 0 } },
        _sum: { amount: true },
      }),
      this.prisma.ledgerEntry.aggregate({
        where: { walletId: wallet.id, type: LedgerEntryType.SALE_PROCEEDS, amount: { gt: 0 } },
        _sum: { amount: true },
      }),
      this.prisma.ledgerEntry.aggregate({
        where: { walletId: wallet.id, type: LedgerEntryType.PLATFORM_FEE },
        _sum: { amount: true },
      }),
    ]);

    return {
      totalBought: Math.abs(totalBought._sum.amount ?? 0),
      totalSold: totalSold._sum.amount ?? 0,
      totalFees: Math.abs(totalFees._sum.amount ?? 0),
    };
  }
}
