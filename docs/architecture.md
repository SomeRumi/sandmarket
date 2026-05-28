# Architecture Overview

## System Diagram

```
┌──────────────────────────────────────────────────────────────────┐
│                         Browser / Mobile                          │
│                    Next.js 15 (apps/web)                          │
│              React Query · Zustand · Tailwind CSS                 │
└─────────────────────────────┬────────────────────────────────────┘
                              │ HTTPS
                              ▼
┌──────────────────────────────────────────────────────────────────┐
│                      NestJS API (apps/api)                        │
│                                                                    │
│  Auth → JWT/Steam     Wallet → Ledger      Orders → Trade Engine  │
│  Listings → Search    Deposits → Stripe    Withdrawals            │
│  Admin → RBAC         Analytics            Notifications           │
│                                                                    │
│              Global: ValidationPipe · Guards · Filters            │
└──────┬─────────────────────────┬────────────────────────┬─────────┘
       │                         │                        │
       ▼                         ▼                        ▼
┌──────────────┐    ┌────────────────────┐    ┌──────────────────┐
│  PostgreSQL  │    │       Redis        │    │  BullMQ Worker   │
│   Prisma ORM │    │  Cache · Sessions  │    │  (apps/worker)   │
│   Migrations │    │  Rate Limits       │    │  Listing Expiry  │
│   40+ models │    │  Job Queues        │    │  Trade Poller    │
└──────────────┘    └────────────────────┘    │  Price Snapshot  │
                                               │  Reconciliation  │
                                               └──────────────────┘
```

## Request Lifecycle

```
Browser → nginx TLS → NestJS
  → JwtAuthGuard (verify Bearer token, load user)
  → RolesGuard (check role requirements)
  → ValidationPipe (strip/validate DTO)
  → Controller → Service
  → Prisma → PostgreSQL
  → TransformInterceptor (wrap response)
  → LoggingInterceptor (log timing)
  → Browser
```

## Money Flow

```
Buyer deposits → Stripe → Webhook → LedgerService.credit(DEPOSIT)
                                   → Wallet.availableBalance++

Buyer purchases listing:
  → SELECT listing FOR UPDATE (serializable tx)
  → LedgerService.debit(PURCHASE) → Wallet.availableBalance--
  → Order created RESERVED
  → TradeService.initiateTrade()

Trade completes:
  → LedgerService.credit(SALE_PROCEEDS) → seller.availableBalance++
  → LedgerService.credit(PLATFORM_FEE) → platform.availableBalance++
  → Order COMPLETED, Listing SOLD, SaleRecord created

Seller withdraws:
  → available → held (request)
  → Admin reviews → APPROVED
  → held → paid out (external)
  → Wallet.heldBalance-- , Wallet.totalWithdrawn++
```

## Key Design Decisions

### Serializable transaction isolation for purchases
The buy flow uses `Prisma.$transaction(..., { isolationLevel: 'Serializable' })` with `SELECT ... FOR UPDATE` on the listing row. This is the only way to guarantee that two concurrent buyers cannot both succeed — optimistic locking alone is insufficient.

### Immutable ledger entries
Balance columns are maintained for query performance, but all changes produce immutable `LedgerEntry` records with `idempotencyKey` unique constraints. This provides a complete audit trail and makes the system safe to replay.

### Provider abstractions for all external integrations
`PaymentProvider`, `TradeProvider`, and `InventoryProvider` are abstract classes. Dev/test uses mock implementations. Production swaps in real integrations. This means the marketplace can launch and iterate without being blocked on any single integration.

### Fee calculated server-side only
`WalletService.calculateFee()` is the single source of truth for platform fees. The fee rate comes from environment config (defaulting to 2%), never from client input. The fee rate is also stored per-listing at creation time so historical records are accurate if the rate changes.

### Worker separation
Long-running jobs (trade polling, listing expiry, price snapshots, reconciliation) run in `apps/worker` — a separate process connected to the same DB and Redis. This keeps the API response times clean and allows independent scaling.

## Data Flow: Stripe Webhook

```
Stripe POSTs to /api/v1/deposits/webhook
  → Raw body preserved (NestJS rawBody option)
  → stripe.webhooks.constructEvent() verifies signature
  → DepositWebhookEvent upserted (idempotency by providerEventId)
  → If payment_intent.succeeded:
      → Find Deposit by providerIntentId
      → Prisma transaction:
          → Wallet.availableBalance += amount
          → LedgerEntry created
          → Deposit.status = COMPLETED
          → WebhookEvent.processed = true
  → EventEmitter fires 'deposit.completed'
  → NotificationsService creates in-app notification
```
