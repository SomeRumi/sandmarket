import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { TerminusModule } from '@nestjs/terminus';
import { BullModule } from '@nestjs/bullmq';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { WalletModule } from './wallet/wallet.module';
import { ItemsModule } from './items/items.module';
import { ListingsModule } from './listings/listings.module';
import { OrdersModule } from './orders/orders.module';
import { DepositsModule } from './deposits/deposits.module';
import { WithdrawalsModule } from './withdrawals/withdrawals.module';
import { TradeModule } from './trade/trade.module';
import { NotificationsModule } from './notifications/notifications.module';
import { DisputesModule } from './disputes/disputes.module';
import { AdminModule } from './admin/admin.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { HealthModule } from './health/health.module';
import { WebhooksModule } from './webhooks/webhooks.module';
import { InventoryModule } from './inventory/inventory.module';
import { FeatureFlagsModule } from './feature-flags/feature-flags.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '.env.local'] }),

    ThrottlerModule.forRoot([
      { name: 'default', ttl: 60000, limit: 120 },
      { name: 'auth', ttl: 60000, limit: 10 },
      { name: 'deposit', ttl: 3600000, limit: 20 },
    ]),

    EventEmitterModule.forRoot({ wildcard: true, delimiter: '.', maxListeners: 20 }),

    ScheduleModule.forRoot(),
    TerminusModule,

    BullModule.forRoot({
      connection: { url: process.env.REDIS_URL || 'redis://localhost:6379' },
    }),

    PrismaModule,
    AuthModule,
    UsersModule,
    WalletModule,
    ItemsModule,
    ListingsModule,
    OrdersModule,
    DepositsModule,
    WithdrawalsModule,
    TradeModule,
    NotificationsModule,
    DisputesModule,
    AdminModule,
    AnalyticsModule,
    HealthModule,
    WebhooksModule,
    InventoryModule,
    FeatureFlagsModule,
  ],
})
export class AppModule {}
