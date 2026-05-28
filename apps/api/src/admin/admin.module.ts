// admin.module.ts
import { Module } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import { WithdrawalsModule } from '../withdrawals/withdrawals.module';
import { WalletModule } from '../wallet/wallet.module';
import { AuditLogService } from '../common/services/audit-log.service';
import { DisputesModule } from '../disputes/disputes.module';

@Module({
  imports: [WithdrawalsModule, WalletModule, DisputesModule],
  controllers: [AdminController],
  providers: [AdminService, AuditLogService],
})
export class AdminModule {}
