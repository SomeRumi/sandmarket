export interface InitiateTradeParams {
  orderId: string;
  buyerSteamId?: string;
  sellerSteamId?: string;
  assetId?: string;
  itemName: string;
  metadata?: Record<string, unknown>;
}

export interface TradeResult {
  providerRef: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  message?: string;
}

export interface TradeStatusResult {
  providerRef: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  completedAt?: Date;
  message?: string;
}

export abstract class TradeProvider {
  abstract readonly name: string;
  abstract initiateTrade(params: InitiateTradeParams): Promise<TradeResult>;
  abstract checkTradeStatus(providerRef: string): Promise<TradeStatusResult>;
  abstract cancelTrade(providerRef: string): Promise<void>;
}
