import { Module } from '@nestjs/common';
import { WalletService } from './wallet.service';
import { WalletController } from './wallet.controller';
import { LedgerService } from './ledger.service';
import { AuditLogService } from '../common/services/audit-log.service';

@Module({
  controllers: [WalletController],
  providers: [WalletService, LedgerService, AuditLogService],
  exports: [WalletService, LedgerService],
})
export class WalletModule {}
