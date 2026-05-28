import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WalletService } from '../wallet/wallet.service';
import { AuditLogService } from '../common/services/audit-log.service';
import { UserStatus, UserRole, ListingStatus, AuditAction } from '@prisma/client';

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly walletService: WalletService,
    private readonly auditLog: AuditLogService,
  ) {}

  async getUsers(page = 1, limit = 30, status?: UserStatus, q?: string) {
    const where: any = {};
    if (status) where.status = status;
    if (q) where.OR = [{ username: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }];
    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where, include: { wallet: true, profile: true, riskFlags: { where: { resolved: false } } },
        orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { users, total };
  }

  async getUserDetail(userId: string) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        wallet: true, profile: true, linkedAccounts: true,
        deposits: { orderBy: { createdAt: 'desc' }, take: 10 },
        withdrawals: { orderBy: { createdAt: 'desc' }, take: 10 },
        buyerOrders: { orderBy: { createdAt: 'desc' }, take: 10, include: { listing: { include: { item: true } } } },
        sellerOrders: { orderBy: { createdAt: 'desc' }, take: 10, include: { listing: { include: { item: true } } } },
        riskFlags: true, kycCase: true,
        auditLogsTarget: { orderBy: { createdAt: 'desc' }, take: 50 },
      },
    });
  }

  async banUser(targetId: string, actorId: string, reason: string) {
    const user = await this.prisma.user.update({ where: { id: targetId }, data: { status: UserStatus.BANNED } });
    await this.auditLog.log({ actorId, targetId, targetType: 'user', action: AuditAction.USER_BANNED, metadata: { reason } });
    this.logger.warn(`User ${targetId} banned by ${actorId}: ${reason}`);
    return user;
  }

  async freezeUser(targetId: string, actorId: string, reason: string) {
    await this.prisma.user.update({ where: { id: targetId }, data: { status: UserStatus.FROZEN } });
    await this.walletService.freezeWallet(targetId, 0, reason, actorId); // flag wallet
    await this.auditLog.log({ actorId, targetId, targetType: 'user', action: AuditAction.WALLET_FROZEN, metadata: { reason } });
  }

  async unfreezeUser(targetId: string, actorId: string) {
    await this.prisma.user.update({ where: { id: targetId }, data: { status: UserStatus.ACTIVE } });
    await this.auditLog.log({ actorId, targetId, targetType: 'user', action: AuditAction.USER_UNFROZEN });
  }

  async changeUserRole(targetId: string, actorId: string, role: UserRole) {
    await this.prisma.user.update({ where: { id: targetId }, data: { role } });
    await this.auditLog.log({ actorId, targetId, targetType: 'user', action: AuditAction.USER_ROLE_CHANGED, after: { role } });
  }

  async addAdminNote(targetId: string, targetType: string, actorId: string, content: string) {
    return this.prisma.adminNote.create({ data: { targetId, targetType, authorId: actorId, content } });
  }

  async getListings(status?: ListingStatus, page = 1, limit = 30) {
    const where = status ? { status } : {};
    const [listings, total] = await this.prisma.$transaction([
      this.prisma.listing.findMany({
        where, include: { item: true, seller: { select: { id: true, username: true } } },
        orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit,
      }),
      this.prisma.listing.count({ where }),
    ]);
    return { listings, total };
  }

  async putListingUnderReview(listingId: string, actorId: string, reason: string) {
    await this.prisma.$transaction([
      this.prisma.listing.update({ where: { id: listingId }, data: { status: ListingStatus.UNDER_REVIEW, reviewReason: reason } }),
      this.prisma.listingEvent.create({ data: { listingId, type: 'under_review', actorId, note: reason } }),
    ]);
    await this.auditLog.log({ actorId, targetId: listingId, targetType: 'listing', action: AuditAction.LISTING_UNDER_REVIEW, metadata: { reason } });
  }

  async getDeposits(status?: string, page = 1, limit = 30) {
    const where = status ? { status: status as any } : {};
    const [deposits, total] = await this.prisma.$transaction([
      this.prisma.deposit.findMany({ where, include: { user: { select: { id: true, username: true } } }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      this.prisma.deposit.count({ where }),
    ]);
    return { deposits, total };
  }

  async getWithdrawals(status?: string, page = 1, limit = 30) {
    const where = status ? { status: status as any } : {};
    const [withdrawals, total] = await this.prisma.$transaction([
      this.prisma.withdrawal.findMany({ where, include: { user: { select: { id: true, username: true } } }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      this.prisma.withdrawal.count({ where }),
    ]);
    return { withdrawals, total };
  }

  async getAuditLogs(page = 1, limit = 50, targetId?: string) {
    const where = targetId ? { OR: [{ actorId: targetId }, { targetId }] } : {};
    const [logs, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where, include: { actor: { select: { id: true, username: true } } },
        orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { logs, total };
  }

  async getSiteSettings() {
    const settings = await this.prisma.siteSetting.findMany();
    return Object.fromEntries(settings.map((s) => [s.key, s.value]));
  }

  async updateSiteSetting(key: string, value: string, actorId: string) {
    const before = await this.prisma.siteSetting.findUnique({ where: { key } });
    const setting = await this.prisma.siteSetting.upsert({
      where: { key }, create: { key, value, updatedBy: actorId }, update: { value, updatedBy: actorId },
    });
    await this.auditLog.log({ actorId, action: AuditAction.SITE_SETTING_CHANGED, before: { [key]: before?.value }, after: { [key]: value } });
    return setting;
  }

  async getFeatureFlags() {
    return this.prisma.featureFlag.findMany();
  }

  async setFeatureFlag(key: string, value: boolean, actorId: string) {
    const flag = await this.prisma.featureFlag.upsert({
      where: { key }, create: { key, value, updatedBy: actorId }, update: { value, updatedBy: actorId },
    });
    await this.auditLog.log({ actorId, action: AuditAction.FEATURE_FLAG_CHANGED, after: { [key]: value } });
    return flag;
  }

  async getManualReviewQueue() {
    const [deposits, withdrawals, listings, users] = await Promise.all([
      this.prisma.deposit.findMany({ where: { status: 'MANUAL_REVIEW' }, include: { user: { select: { id: true, username: true } } } }),
      this.prisma.withdrawal.findMany({ where: { status: 'UNDER_REVIEW' }, include: { user: { select: { id: true, username: true } } } }),
      this.prisma.listing.findMany({ where: { status: 'UNDER_REVIEW' }, include: { item: true, seller: { select: { id: true, username: true } } } }),
      this.prisma.user.findMany({ where: { status: 'UNDER_REVIEW' } }),
    ]);
    return { deposits, withdrawals, listings, users };
  }

  async getLedgerEntries(userId?: string, page = 1, limit = 50) {
    const where = userId ? { wallet: { userId } } : {};
    const [entries, total] = await this.prisma.$transaction([
      this.prisma.ledgerEntry.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      this.prisma.ledgerEntry.count({ where }),
    ]);
    return { entries, total };
  }
}
