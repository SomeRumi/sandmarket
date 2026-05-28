# Admin Operations Guide

## Accessing the Admin Panel

Web UI: `http://localhost:3000/admin` (requires ADMIN role)
API: `http://localhost:3001/api/v1/admin/*` (requires admin JWT)

Dev login as admin:
```bash
curl -X POST http://localhost:3001/api/v1/auth/dev-login \
  -H "Content-Type: application/json" \
  -d '{"username": "admin"}'
```

## Daily Operations Checklist

1. **Review withdrawal queue** — `/admin/withdrawals?status=UNDER_REVIEW`
   - Check payout details, verify user identity if needed
   - Approve or reject with reason
   
2. **Check pending deposits** — `/admin/deposits?status=MANUAL_REVIEW`
   - Review fraud scores, flag suspicious deposits

3. **Open disputes** — `/admin/disputes?status=OPEN`
   - Investigate, communicate with parties
   - Resolve with explanation

4. **Manual review queue** — `/admin/review-queue`
   - Consolidated view of all items needing attention

## Managing Users

### Viewing a user's full profile
```
GET /api/v1/admin/users/:userId
```
Returns: wallet balance, ledger history, all orders, deposits, withdrawals, risk flags, KYC status, audit log.

### Banning a user
```
POST /api/v1/admin/users/:userId/ban
{ "reason": "Fraudulent transactions" }
```
Immediately blocks all activity. Logged in audit trail.

### Freezing a user's funds
```
POST /api/v1/admin/users/:userId/freeze
{ "reason": "Suspected money laundering - pending review" }
```
Sets status to FROZEN, blocks withdrawals.

### Adjusting a wallet balance (admin correction)
```
POST /api/v1/wallet/admin-adjust (via WalletService.adminAdjustBalance)
```
Creates a ledger entry with type ADJUSTMENT and audit log.

## Feature Flags Reference

| Flag | Default | Description |
|---|---|---|
| `deposits_enabled` | true | Allow new fiat deposits |
| `withdrawals_enabled` | true | Allow withdrawal requests |
| `trading_enabled` | true | Allow order creation |
| `selling_enabled` | true | Allow listing creation |
| `buying_enabled` | true | Allow purchases |
| `maintenance_mode` | false | Block all operations, show maintenance banner |

Toggle via:
```
PUT /api/v1/admin/feature-flags/deposits_enabled
{ "value": false }
```

## Site Settings Reference

| Key | Default | Description |
|---|---|---|
| `platform_fee_rate` | `0.02` | Fee fraction (0.02 = 2%) |
| `min_deposit_cents` | `500` | $5 minimum deposit |
| `max_deposit_cents` | `500000` | $5,000 maximum deposit |
| `min_withdrawal_cents` | `1000` | $10 minimum withdrawal |
| `max_withdrawal_cents` | `200000` | $2,000 maximum withdrawal |
| `announcement_banner` | `` | Text shown on homepage (empty = hidden) |
| `announcement_enabled` | `false` | Show/hide banner |

Note: Changing `platform_fee_rate` only affects **new** listings. Existing listings retain their original rate.

## Reconciliation

Daily reconciliation runs automatically via the worker. Manual trigger:
```bash
# Enqueue a manual reconciliation job
# (Add a BullMQ job to the 'reconciliation' queue)
```

Review results in `ReconciliationRun` table. Negative wallet balances and stuck orders are flagged as errors.

## Ledger Explorer

Query ledger entries for any wallet:
```
GET /api/v1/admin/ledger?userId=<userId>
```

Useful for investigating discrepancies. Every balance change has a corresponding ledger entry with description, reference ID, and idempotency key.
