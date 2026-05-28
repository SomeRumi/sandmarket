# Ledger & Wallet Architecture

## Overview

SandMarket uses a **double-entry-inspired ledger** for all monetary operations. Every balance change produces an immutable `LedgerEntry` record. This provides a complete, auditable trail of every cent that moves through the platform.

## Data Model

```
Wallet
  id
  userId (unique)
  availableBalance   ← spendable, withdrawable
  pendingBalance     ← incoming funds not yet settled
  heldBalance        ← withdrawal requests awaiting payout
  frozenBalance      ← admin-frozen funds (fraud hold)
  version            ← optimistic lock counter
```

```
LedgerEntry
  walletId
  type               ← DEPOSIT | WITHDRAWAL | PURCHASE | SALE_PROCEEDS | PLATFORM_FEE | ...
  balanceType        ← AVAILABLE | PENDING | HELD | FROZEN
  amount             ← positive = credit, negative = debit (cents)
  balanceBefore
  balanceAfter
  idempotencyKey     ← unique constraint prevents double-processing
  referenceId        ← orderId / depositId / withdrawalId
  referenceType
```

## Concurrency Safety

All debit operations use `SELECT ... FOR UPDATE` to lock the wallet row before modifying it. This prevents race conditions where two simultaneous purchases could both pass the balance check.

```sql
-- Executed inside a transaction before any balance modification
SELECT * FROM "Wallet" WHERE id = $walletId FOR UPDATE;
```

The `version` field provides an additional optimistic locking layer for non-critical updates.

## Idempotency

Every ledger entry has an optional `idempotencyKey` with a unique database constraint. The `LedgerService` checks for an existing entry before executing any operation. This means:

- Webhook retries from Stripe won't double-credit deposits
- Order settlement retried by the trade engine won't double-pay sellers
- Safe to retry any money operation with the same idempotency key

## Transaction Isolation

Buy flow uses `Prisma.$transaction(..., { isolationLevel: 'Serializable' })`. This ensures that:
1. Two concurrent buyers cannot both purchase the same listing
2. Balance checks are consistent with balance updates

## Complete Order Settlement Flow

```
Order created (buyer debited):
  LedgerEntry { walletId: buyer.wallet, type: PURCHASE, amount: -X }

Trade completes successfully:
  LedgerEntry { walletId: seller.wallet, type: SALE_PROCEEDS, amount: +(X - fee) }
  LedgerEntry { walletId: platform.wallet, type: PLATFORM_FEE, amount: +fee }

Trade fails (refund):
  LedgerEntry { walletId: buyer.wallet, type: REFUND, amount: +X }
```

## Balance Types

| Type | Description |
|---|---|
| `AVAILABLE` | Can spend, list, or withdraw |
| `PENDING` | Incoming (e.g. incoming deposit not yet confirmed) |
| `HELD` | Withdrawal requested but not yet paid out |
| `FROZEN` | Admin hold — cannot be used until unfrozen |

## Fee Calculation

Canonical calculation (always server-side, never client-trusted):

```typescript
const platformFee = Math.round(priceUsd * platformFeeRate);  // default 0.02
const sellerProceeds = priceUsd - platformFee;
// platformFee + sellerProceeds === priceUsd (always true)
```

The `platformFeeRate` is stored per-listing at creation time so historical rates are preserved if the platform rate changes.
