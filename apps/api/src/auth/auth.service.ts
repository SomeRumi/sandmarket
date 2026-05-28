import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../common/services/audit-log.service';
import { AuditAction } from '@prisma/client';
import { randomBytes } from 'crypto';
import { addDays, addMinutes } from 'date-fns';
import { ErrorCode, AppError } from '@sandmarket/types';

export interface SteamProfile {
  id: string;
  displayName: string;
  photos: { value: string }[];
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly auditLog: AuditLogService,
  ) {}

  async findOrCreateSteamUser(
    profile: SteamProfile,
    ipAddress?: string,
  ) {
    const steamId = profile.id;
    const displayName = profile.displayName;
    const avatarUrl = profile.photos?.[0]?.value ?? null;

    // Try to find existing linked account
    let linkedAccount = await this.prisma.linkedAccount.findUnique({
      where: { provider_providerAccountId: { provider: 'steam', providerAccountId: steamId } },
      include: { user: true },
    });

    let user = linkedAccount?.user;

    if (!user) {
      // Create new user and wallet
      const username = await this.generateUsername(displayName);
      user = await this.prisma.$transaction(async (tx) => {
        const newUser = await tx.user.create({
          data: {
            steamId,
            username,
            avatarUrl,
            registrationIp: ipAddress,
            profile: {
              create: { displayName },
            },
            wallet: {
              create: {},
            },
          },
        });

        await tx.linkedAccount.create({
          data: {
            userId: newUser.id,
            provider: 'steam',
            providerAccountId: steamId,
            displayName,
            avatarUrl,
          },
        });

        return newUser;
      });

      await this.auditLog.log({
        actorId: user.id,
        targetId: user.id,
        targetType: 'user',
        action: AuditAction.USER_CREATED,
        ipAddress,
        metadata: { steamId, username: user.username },
      });

      this.logger.log(`New user created: ${user.id} (Steam: ${steamId})`);
    } else {
      // Update avatar/display if changed
      if (user.avatarUrl !== avatarUrl || linkedAccount?.displayName !== displayName) {
        await this.prisma.linkedAccount.update({
          where: { id: linkedAccount!.id },
          data: { displayName, avatarUrl },
        });
        await this.prisma.user.update({
          where: { id: user.id },
          data: { avatarUrl, lastLoginAt: new Date(), lastLoginIp: ipAddress },
        });
      }
    }

    return user;
  }

  async issueTokens(userId: string, ipAddress?: string, userAgent?: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });

    const payload = { sub: user.id, role: user.role };
    const accessToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_SECRET,
      expiresIn: process.env.JWT_EXPIRES_IN || '15m',
    });
    const refreshToken = randomBytes(64).toString('hex');

    await this.prisma.session.create({
      data: {
        userId,
        token: accessToken,
        refreshToken,
        ipAddress,
        userAgent,
        expiresAt: addDays(new Date(), 7),
      },
    });

    await this.prisma.user.update({
      where: { id: userId },
      data: { lastLoginAt: new Date(), lastLoginIp: ipAddress },
    });

    return { accessToken, refreshToken, user };
  }

  async refreshTokens(refreshToken: string, ipAddress?: string, userAgent?: string) {
    const session = await this.prisma.session.findUnique({
      where: { refreshToken },
      include: { user: true },
    });

    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw new AppError(ErrorCode.SESSION_EXPIRED, 'Session expired or revoked.', 401);
    }

    // Revoke old session
    await this.prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });

    return this.issueTokens(session.userId, ipAddress, userAgent);
  }

  async revokeSession(userId: string, sessionToken: string) {
    await this.prisma.session.updateMany({
      where: { userId, token: sessionToken },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllSessions(userId: string) {
    await this.prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async getActiveSessions(userId: string) {
    return this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, ipAddress: true, userAgent: true, createdAt: true, expiresAt: true },
    });
  }

  private async generateUsername(base: string): Promise<string> {
    const cleaned = base.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20) || 'user';
    let username = cleaned;
    let attempt = 0;
    while (await this.prisma.user.findUnique({ where: { username } })) {
      attempt++;
      username = `${cleaned}${Math.floor(Math.random() * 9999)}`;
      if (attempt > 10) username = `user_${randomBytes(4).toString('hex')}`;
    }
    return username;
  }
}
