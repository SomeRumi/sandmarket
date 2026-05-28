# Compliance Considerations

> **Disclaimer:** This document outlines the compliance-aware architecture built into SandMarket. It is not legal advice. Engage qualified legal counsel before operating a real-money marketplace in any jurisdiction.

## Platform Classification

SandMarket facilitates peer-to-peer sales of digital cosmetic items for real money. Depending on jurisdiction this may be classified as:
- A payment intermediary (requiring money transmitter licensing)
- A marketplace operator
- A virtual goods exchange

Classification determines the regulatory regime. Consult counsel before launch.

## KYC / AML Architecture

A `KycCasePlaceholder` record exists per user with fields for:
- Status: `NOT_STARTED | PENDING | APPROVED | REJECTED | MANUAL_REVIEW`
- Level: 0 (none), 1 (basic), 2 (enhanced due diligence)
- Provider reference (for Persona, Onfido, Jumio, etc.)

KYC gates can be inserted at:
- First deposit above a configurable threshold
- Withdrawal requests above a threshold
- Account upgrade to higher limits

### AML Signals Currently Implemented

| Signal | Action |
|---|---|
| Daily deposits > $10,000 | Warning log, risk flag |
| Deposit marked `flaggedForReview` | Routes to `MANUAL_REVIEW` |
| User `adminHold` | Funds frozen, deposits blocked |
| Withdrawal `UNDER_REVIEW` status | Manual approval required |

## Sanctions Screening

The `RiskFlag` model supports `type: 'sanctions_hit'`. Integration points:
1. On user registration — screen name/email against OFAC/SDN list
2. On withdrawal request — screen payout destination
3. On large deposit — re-screen user

Wire up to Chainalysis, Comply Advantage, or similar via a `SanctionsProvider` abstraction (not yet implemented — add as a service in the compliance module).

## Age Verification

- Users must be 18+ to use the platform (enforced by Terms acceptance)
- `acceptedTermsAt` and `acceptedRiskAt` timestamps are stored with IP address
- `UserAcceptance` table records each document acceptance with version, timestamp, and IP
- For stricter age gating, add DOB collection to the KYC flow

## Jurisdiction Feature Flags

The `FeatureFlag` table supports per-feature toggles. To disable features by region:
1. Add a flag: `deposits_enabled_us`, `withdrawals_enabled_eu`, etc.
2. Check the user's `country` field (populated from Cloudflare `CF-IPCountry` header on deposit)
3. Evaluate the flag in the relevant service before processing

Currently implemented flags:
- `deposits_enabled` — global deposit on/off
- `withdrawals_enabled` — global withdrawal on/off
- `trading_enabled` — global trading on/off
- `selling_enabled` — listing creation on/off
- `buying_enabled` — purchase on/off
- `maintenance_mode` — platform-wide freeze

## Chargeback Handling

The `LedgerEntryType.CHARGEBACK` type exists for chargeback events from Stripe. Webhook flow:
1. Stripe fires `charge.dispute.created`
2. `DepositsController` receives it via `/deposits/webhook`
3. Lookup the original deposit by charge ID
4. Create a `CHARGEBACK` ledger entry debiting the user's balance
5. Flag the user's account for review
6. If balance insufficient, create a `RiskFlag` for collections

## Data Residency

No specific data residency controls are currently implemented. Add these if required:
- PostgreSQL in the target region (AWS RDS, Supabase, etc.)
- S3 bucket in target region for assets
- Redis in target region

## Record Retention

Financial records (ledger entries, deposits, withdrawals, orders, sale records) should be retained for a minimum of 7 years in most jurisdictions. Do not implement automated deletion of these records.

User PII can be anonymized (not deleted) after account closure, preserving the financial trail.

## Reporting

For high-volume operators, implement:
- SAR (Suspicious Activity Report) filing workflow
- CTR (Currency Transaction Report) for cash-equivalent transactions > $10,000/day
- 1099-K generation for US sellers with > $600/year in proceeds
