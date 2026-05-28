import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../common/services/audit-log.service';
import { AppError, ErrorCode } from '@sandmarket/types';
import { AuditAction } from '@prisma/client';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService, private readonly auditLog: AuditLogService) {}

  async getPublicProfile(username: string) {
    const user = await this.prisma.user.findUnique({
      where: { username },
      select: {
        id: true, username: true, avatarUrl: true, createdAt: true,
        reputationScore: true, totalSales: true, totalPurchases: true, status: true,
        profile: { select: { bio: true, displayName: true, isPublic: true } },
        listings: { where: { status: 'ACTIVE' }, take: 6, include: { item: true }, orderBy: { createdAt: 'desc' } },
      },
    });
    if (!user) throw new AppError(ErrorCode.USER_NOT_FOUND, 'User not found.', 404);
    if (user.profile && !user.profile.isPublic) {
      return { id: user.id, username: user.username, avatarUrl: user.avatarUrl, status: user.status };
    }
    return user;
  }

  async getMe(userId: string) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        profile: true,
        wallet: { select: { availableBalance: true, pendingBalance: true, heldBalance: true, frozenBalance: true, currency: true } },
        linkedAccounts: { select: { provider: true, providerAccountId: true, displayName: true, createdAt: true } },
      },
    });
  }

  async updateProfile(userId: string, data: { bio?: string; displayName?: string; twitterHandle?: string; discordHandle?: string }) {
    return this.prisma.userProfile.update({ where: { userId }, data });
  }

  async updateNotificationPreferences(userId: string, prefs: Record<string, boolean>) {
    return this.prisma.userProfile.update({ where: { userId }, data: prefs });
  }

  async acceptTerms(userId: string, version: string, ipAddress?: string) {
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { acceptedTermsAt: new Date(), termsVersion: version } }),
      this.prisma.userAcceptance.create({ data: { userId, documentType: 'terms', version, ipAddress } }),
    ]);
  }

  async acceptPrivacy(userId: string, version: string, ipAddress?: string) {
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { acceptedPrivacyAt: new Date(), privacyVersion: version } }),
      this.prisma.userAcceptance.create({ data: { userId, documentType: 'privacy', version, ipAddress } }),
    ]);
  }
}
