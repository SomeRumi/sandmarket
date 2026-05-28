import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditAction } from '@prisma/client';

interface AuditLogParams {
  actorId?: string;
  targetId?: string;
  targetType?: string;
  action: AuditAction;
  ipAddress?: string;
  userAgent?: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class AuditLogService {
  constructor(private readonly prisma: PrismaService) {}

  async log(params: AuditLogParams) {
    return this.prisma.auditLog.create({
      data: {
        actorId: params.actorId,
        targetId: params.targetId,
        targetType: params.targetType,
        action: params.action,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        before: params.before as any,
        after: params.after as any,
        metadata: params.metadata as any,
      },
    });
  }
}
