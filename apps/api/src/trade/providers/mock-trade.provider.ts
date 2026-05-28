import { Injectable, Logger } from '@nestjs/common';
import { TradeProvider, InitiateTradeParams, TradeResult, TradeStatusResult } from './trade-provider.abstract';
import { randomUUID } from 'crypto';

const MOCK_TRADES = new Map<string, { status: string; completedAt?: Date; createdAt: Date }>();

@Injectable()
export class MockTradeProvider extends TradeProvider {
  readonly name = 'mock';
  private readonly logger = new Logger(MockTradeProvider.name);

  async initiateTrade(params: InitiateTradeParams): Promise<TradeResult> {
    const ref = `mock_trade_${randomUUID().slice(0, 12)}`;
    MOCK_TRADES.set(ref, { status: 'in_progress', createdAt: new Date() });
    this.logger.debug(`Mock trade initiated: ${ref} for order ${params.orderId}`);

    // Simulate async completion after 3 seconds in dev
    setTimeout(() => {
      const trade = MOCK_TRADES.get(ref);
      if (trade) {
        trade.status = 'completed';
        trade.completedAt = new Date();
        this.logger.debug(`Mock trade completed: ${ref}`);
      }
    }, 3000);

    return { providerRef: ref, status: 'in_progress' };
  }

  async checkTradeStatus(providerRef: string): Promise<TradeStatusResult> {
    const trade = MOCK_TRADES.get(providerRef);
    if (!trade) return { providerRef, status: 'failed', message: 'Trade not found' };
    return {
      providerRef,
      status: trade.status as any,
      completedAt: trade.completedAt,
    };
  }

  async cancelTrade(providerRef: string): Promise<void> {
    MOCK_TRADES.delete(providerRef);
  }
}
