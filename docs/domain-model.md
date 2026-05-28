# Domain Model

## Core Entities

### User
Central entity. Has one `Wallet`, one `UserProfile`, many `LinkedAccount`s (Steam), many `Session`s. Status: ACTIVE | RESTRICTED | UNDER_REVIEW | FROZEN | BANNED. Role: USER | MODERATOR | ADMIN | FINANCE_ADMIN | SUPPORT_AGENT.

### Wallet + LedgerEntry
Every user has exactly one `Wallet`. All monetary operations produce immutable `LedgerEntry` records. Four balance buckets: available, pending, held, frozen. `version` field provides optimistic locking. See `docs/ledger-and-wallet.md`.

### Item + Collection + Category
Normalized item catalog. Items have a rarity, category, collection, tags, and price history. `marketHash` is a unique key for deduplication when importing from external sources.

### ItemOwnership
Records which user owns which item (with asset-level granularity via `assetId`). Tracks tradability state. Created/updated by `InventoryService.syncUserInventory()`.

### Listing
A seller's offer to sell an item at a price. Has a lifecycle: DRAFT → ACTIVE → RESERVED (during buy) → SOLD | CANCELLED | EXPIRED. Stores `platformFeeRate` and computed `platformFee`/`sellerProceeds` at creation time.

### Order
Created atomically when a buyer purchases a listing. Links buyer, seller, listing, and item. Drives the financial settlement. Has a parallel `TradeSession` for item transfer.

### TradeSession + TradeEvent
Manages the item transfer lifecycle. Provider-agnostic. Polls for status. Times out after 30 minutes. On completion, triggers `OrderService.completeOrder()` which settles the ledger.

### Deposit + DepositWebhookEvent
Tracks fiat deposits. `DepositWebhookEvent` stores raw webhook payloads for replay/audit. Idempotent processing via `providerEventId` unique constraint.

### Withdrawal
Tracks seller withdrawal requests. Flows: PENDING → UNDER_REVIEW → APPROVED → PAID. Rejection returns funds from held to available.

## Relationship Summary

```
User ──1:1──► Wallet ──1:N──► LedgerEntry
     ──1:1──► UserProfile
     ──1:N──► LinkedAccount (Steam)
     ──1:N──► Session
     ──1:N──► Listing ──N:1──► Item ──N:1──► Category
                              │              N:1──► Collection
                              └──1:1──► Order ──1:1──► TradeSession
     ──1:N──► Deposit
     ──1:N──► Withdrawal
     ──1:N──► Notification
     ──1:1──► KycCasePlaceholder
     ──1:N──► RiskFlag
```

## Status State Machines

### Listing
```
DRAFT → ACTIVE → RESERVED → SOLD
              ↘ CANCELLED
              ↘ EXPIRED
              ↘ UNDER_REVIEW → ACTIVE | CANCELLED
```

### Order
```
PENDING_PAYMENT → RESERVED → AWAITING_ITEM_TRANSFER → TRANSFER_IN_PROGRESS → DELIVERED → COMPLETED
                           ↘ REFUNDED                ↘ FAILED → REFUNDED
                           ↘ DISPUTED → COMPLETED | REFUNDED
```

### Deposit
```
PENDING → PROCESSING → COMPLETED
                     ↘ FAILED
                     ↘ MANUAL_REVIEW → COMPLETED | REFUNDED
```

### Withdrawal
```
PENDING → UNDER_REVIEW → APPROVED → PROCESSING → PAID
                       ↘ REJECTED
                       ↘ FAILED
```
