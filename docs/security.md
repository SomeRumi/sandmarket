# Security Architecture

## Authentication

**Steam OpenID 2.0** is used for identity. The server validates the claimed_id returned from Steam against Steam's identity server. JWTs (15-minute expiry) are issued after successful validation. Refresh tokens (7-day expiry) are stored in the database and single-use — each refresh rotates both tokens.

Sessions are stored in PostgreSQL with IP, user-agent, and expiry. All sessions can be revoked individually or globally.

## Authorization

Role-based access control is enforced at every controller endpoint via `JwtAuthGuard` + `RolesGuard`:

| Role | Permissions |
|---|---|
| `USER` | Browse, buy, sell, deposit, withdraw, manage own listings |
| `MODERATOR` | Review listings, add admin notes |
| `SUPPORT_AGENT` | View user details, resolve disputes |
| `FINANCE_ADMIN` | Approve/reject withdrawals, view ledger |
| `ADMIN` | All of the above + ban users, change roles, modify flags |

Every admin action is recorded in `AuditLog` with actor, target, before/after state, and IP.

## Input Validation

All DTOs use `class-validator` decorators enforced by NestJS's global `ValidationPipe` with `whitelist: true` (strips unknown fields) and `forbidNonWhitelisted: true`. Zod validates environment variables at startup — the server refuses to start with invalid config.

## Money Operations

- All balance mutations use `SELECT ... FOR UPDATE` row-locking inside Serializable transactions
- Every ledger operation has an idempotency key with a unique DB constraint
- Fee rate is read from server config, never from client
- Minimum/maximum deposit and withdrawal limits enforced server-side
- Daily deposit volume monitored for AML signals

## API Security

- `helmet()` sets security headers: CSP, X-Frame-Options, X-Content-Type-Options
- CORS limited to configured origins
- Global rate limiting via `@nestjs/throttler` (120 req/min default, 10/min for auth endpoints)
- Webhook signatures verified via Stripe's `constructEvent` before processing
- Raw body preserved for webhook signature verification (not parsed by JSON middleware)

## Fraud & Compliance Hooks

- `RiskFlag` records suspicious signals per user
- `KycCasePlaceholder` holds KYC state (integrates with Persona, Onfido, etc.)
- `adminHold` flag on deposits freezes funds pending review
- `MANUAL_REVIEW` status on withdrawals routes to compliance queue
- Jurisdiction feature flags allow disabling deposits/withdrawals by region
- `UserRestriction` table supports time-limited restrictions on specific capabilities

## Secrets Management

- All secrets validated at startup via Zod — no silent failures
- No secrets logged (logging interceptor strips Authorization headers)
- JWT secrets minimum 32 characters enforced by schema
- `.env.example` documents all required variables; `.env` is gitignored

## Database Security

- Prisma ORM prevents SQL injection via parameterized queries
- `$queryRaw` used sparingly (only for `SELECT FOR UPDATE` locking) with typed params
- Database credentials not logged
- Migrations are versioned and tracked

## Frontend Security

- CSP headers set via Next.js config
- `X-Frame-Options: DENY` prevents clickjacking
- Access tokens stored in memory via Zustand (not localStorage in production)
- Refresh tokens used only server-side in token rotation
- No sensitive data in URL query params

## Audit Trail

Every sensitive action produces an `AuditLog` entry:
- User creation, role changes, bans
- Order creation, completion, refund
- Deposit and withdrawal lifecycle events
- Wallet freezes and adjustments
- Feature flag and site setting changes
- Admin notes

Audit logs are append-only and never deleted.
