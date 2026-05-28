# Trade Engine

## Overview

The trade engine manages the lifecycle of item transfers between sellers and buyers after an order is created. It is intentionally **provider-agnostic** — the actual item transfer mechanism is swapped out via the `TradeProvider` abstraction.

## Provider Abstraction

```typescript
abstract class TradeProvider {
  abstract name: string;
  abstract initiateTrade(params: InitiateTradeParams): Promise<TradeResult>;
  abstract checkTradeStatus(providerRef: string): Promise<TradeStatusResult>;
  abstract cancelTrade(providerRef: string): Promise<void>;
}
```

Implementations:
- **`MockTradeProvider`** — used in development/test. Completes trades after 3 seconds.
- **Real provider** — plug in Steam trade offer API, S&box official item transfer API, or any other officially-supported mechanism.

## Trade Session States

```
PENDING → IN_PROGRESS → COMPLETED
                      ↘ FAILED → (order refunded)
              MANUAL_REVIEW ← (admin intervention)
```

## Cron Polling

`TradeService.pollInProgressTrades()` runs every 30 seconds and:
1. Fetches all IN_PROGRESS trade sessions
2. Calls `checkTradeStatus()` on each
3. Calls `confirmDelivery()` for completed trades (triggers order settlement)
4. Calls `failTrade()` for failed trades (triggers buyer refund)
5. Expires sessions that have passed their `expiresAt` deadline (default 30 minutes)

## Timeout & Retry Policy

| Scenario | Behavior |
|---|---|
| Trade not completed within 30 minutes | Automatically failed, buyer refunded |
| Provider error on `initiateTrade` | Session marked FAILED, order refunded |
| Poll error on single session | Logged, skipped — retried next poll cycle |
| Max attempts exceeded | Session moved to MANUAL_REVIEW |

## Connecting a Real Provider

Replace `MockTradeProvider` in `TradeService` constructor:

```typescript
this.provider = new SteamTradeProvider({
  apiKey: process.env.STEAM_API_KEY,
  botSteamId: process.env.STEAM_BOT_STEAM_ID,
});
```

The provider is responsible for:
1. Creating a Steam trade offer (or equivalent)
2. Monitoring its status
3. Returning a providerRef that can be used to check status later
