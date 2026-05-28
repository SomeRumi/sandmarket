// deposits.module.ts
import { Module } from '@nestjs/common';
import { DepositsService } from './deposits.service';
import { DepositsController } from './deposits.controller';
import { WalletModule } from '../wallet/wallet.module';
import { AuditLogService } from '../common/services/audit-log.service';

@Module({
  imports: [WalletModule],
  controllers: [DepositsController],
  providers: [DepositsService, AuditLogService],
  exports: [DepositsService],
})
export class DepositsModule {}
