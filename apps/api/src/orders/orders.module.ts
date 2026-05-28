// orders.module.ts
import { Module } from '@nestjs/common';
import { OrderService } from './order.service';
import { OrdersController } from './orders.controller';
import { WalletModule } from '../wallet/wallet.module';
import { AuditLogService } from '../common/services/audit-log.service';

@Module({
  imports: [WalletModule],
  controllers: [OrdersController],
  providers: [OrderService, AuditLogService],
  exports: [OrderService],
})
export class OrdersModule {}
