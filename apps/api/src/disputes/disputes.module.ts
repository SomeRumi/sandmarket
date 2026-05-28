// disputes.module.ts
import { Module } from '@nestjs/common';
import { DisputesService } from './disputes.service';
import { DisputesController } from './disputes.controller';
import { AuditLogService } from '../common/services/audit-log.service';

@Module({
  controllers: [DisputesController],
  providers: [DisputesService, AuditLogService],
  exports: [DisputesService],
})
export class DisputesModule {}
