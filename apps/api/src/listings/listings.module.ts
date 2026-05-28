import { Module } from '@nestjs/common';
import { ListingsService } from './listings.service';
import { ListingsController } from './listings.controller';
import { WalletModule } from '../wallet/wallet.module';
import { AuditLogService } from '../common/services/audit-log.service';

@Module({
  imports: [WalletModule],
  controllers: [ListingsController],
  providers: [ListingsService, AuditLogService],
  exports: [ListingsService],
})
export class ListingsModule {}
