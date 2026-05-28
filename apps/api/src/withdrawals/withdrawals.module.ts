// withdrawals.module.ts
import { Module } from '@nestjs/common';
import { WithdrawalsService } from './withdrawals.service';
import { WithdrawalsController } from './withdrawals.controller';
import { WalletModule } from '../wallet/wallet.module';
import { AuditLogService } from '../common/services/audit-log.service';

@Module({
  imports: [WalletModule],
  controllers: [WithdrawalsController],
  providers: [WithdrawalsService, AuditLogService],
  exports: [WithdrawalsService],
})
export class WithdrawalsModule {}
