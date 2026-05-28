# API Overview

Base URL: `/api/v1`  
Full Swagger docs at: `http://localhost:3001/api/docs` (development only)

## Authentication

All authenticated endpoints require:
```
Authorization: Bearer <accessToken>
```

Access tokens expire in 15 minutes. Refresh via:
```
POST /api/v1/auth/refresh
{ "refreshToken": "..." }
```

## Response Envelope

All responses are wrapped:
```json
{ "success": true, "data": { ... } }
```

Paginated responses:
```json
{
  "success": true,
  "data": [...],
  "total": 100,
  "page": 1,
  "limit": 24,
  "totalPages": 5,
  "hasNext": true,
  "hasPrev": false
}
```

Errors:
```json
{ "success": false, "error": "INSUFFICIENT_BALANCE", "message": "...", "timestamp": "...", "path": "..." }
```

## Idempotency

Money-sensitive POST endpoints accept an `X-Idempotency-Key` header. Duplicate requests with the same key return the original response without re-executing.

## Endpoints

### Auth
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/auth/steam` | No | Initiate Steam login |
| GET | `/auth/steam/callback` | No | Steam callback |
| POST | `/auth/refresh` | No | Refresh tokens |
| POST | `/auth/logout` | Yes | Revoke session |
| POST | `/auth/logout-all` | Yes | Revoke all sessions |
| GET | `/auth/sessions` | Yes | List sessions |
| POST | `/auth/dev-login` | No | Dev-only mock login |

### Listings
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/listings` | No | Search listings |
| GET | `/listings/featured` | No | Featured listings |
| GET | `/listings/recently-sold` | No | Recent sales |
| GET | `/listings/:id` | No | Listing detail |
| POST | `/listings` | Yes | Create listing |
| PUT | `/listings/:id/price` | Yes | Update price |
| DELETE | `/listings/:id` | Yes | Cancel listing |
| GET | `/listings/my/active` | Yes | My listings |

### Orders
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/orders` | Yes | Purchase listing |
| GET | `/orders` | Yes | My purchases |
| GET | `/orders/sales` | Yes | My sales |
| GET | `/orders/:id` | Yes | Order detail |

### Wallet
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/wallet` | Yes | Balance summary |
| GET | `/wallet/transactions` | Yes | Transaction history |
| GET | `/wallet/stats` | Yes | Earnings stats |

### Deposits
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/deposits/intent` | Yes | Create payment intent |
| GET | `/deposits` | Yes | Deposit history |
| GET | `/deposits/config` | Yes | Limits + publishable key |
| POST | `/deposits/webhook` | No | Stripe webhook |

### Withdrawals
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/withdrawals` | Yes | Request withdrawal |
| GET | `/withdrawals` | Yes | Withdrawal history |

### Items
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/items` | No | Search items |
| GET | `/items/:id` | No | Item detail |
| GET | `/items/:id/price-history` | No | Price chart data |
| GET | `/items/:id/market-stats` | No | Market depth stats |
| GET | `/items/collections` | No | All collections |
| GET | `/items/categories` | No | All categories |

### Users
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/users/me` | Yes | Current user |
| PUT | `/users/me/profile` | Yes | Update profile |
| POST | `/users/me/accept-terms` | Yes | Record terms acceptance |
| GET | `/users/:username` | No | Public profile |

### Admin (ADMIN / FINANCE_ADMIN / SUPPORT_AGENT roles)
| Method | Path | Description |
|---|---|---|
| GET | `/admin/stats` | Dashboard overview |
| GET/POST | `/admin/users` | User management |
| POST | `/admin/users/:id/ban` | Ban user |
| POST | `/admin/users/:id/freeze` | Freeze account |
| GET | `/admin/withdrawals` | Withdrawal queue |
| POST | `/admin/withdrawals/:id/approve` | Approve withdrawal |
| POST | `/admin/withdrawals/:id/reject` | Reject withdrawal |
| GET | `/admin/deposits` | Deposit log |
| GET | `/admin/disputes` | Open disputes |
| POST | `/admin/disputes/:id/resolve` | Resolve dispute |
| GET | `/admin/ledger` | Ledger explorer |
| GET | `/admin/audit-logs` | Audit trail |
| GET/PUT | `/admin/settings/:key` | Site settings |
| GET/PUT | `/admin/feature-flags/:key` | Feature flags |
| GET | `/admin/review-queue` | Manual review queue |
