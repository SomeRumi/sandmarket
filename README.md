# SandMarket

SandMarket is a full-stack marketplace prototype for trading S&box-style cosmetic items with wallet balances, escrow-style order handling, seller listings, admin tools, and background workers.

The goal of the project is to model the backend and frontend architecture of a real marketplace: authentication, listings, payments, wallet ledger entries, order state transitions, trade polling, and operational dashboards. External services such as Steam item transfers, payment processing, KYC, and email are represented through local development providers or integration placeholders.

## Tech Stack

- **Frontend:** Next.js, React, Tailwind CSS, React Query, Zustand
- **Backend:** NestJS, Prisma, PostgreSQL, Redis
- **Workers:** BullMQ background jobs
- **Testing:** Vitest and Playwright
- **Tooling:** pnpm workspaces, Turborepo, Docker, GitHub Actions

## Project Structure

```text
sandmarket/
├── apps/
│   ├── api/        NestJS REST API
│   ├── web/        Next.js frontend
│   └── worker/     Background jobs
├── packages/
│   ├── config/     Shared environment and TypeScript config
│   └── types/      Shared TypeScript types and enums
├── docs/           Architecture and domain notes
├── e2e/            Playwright tests
└── infrastructure/ Nginx configuration
```

## Features

- Steam-style authentication flow for local development
- Marketplace listings with item metadata and seller profiles
- Wallet balances backed by ledger entries
- Escrow-style purchase flow with order state transitions
- Platform fee calculation handled on the server
- Deposit and withdrawal modules with provider boundaries
- Admin views for users, orders, risk flags, deposits, withdrawals, and disputes
- Background workers for listing expiry, trade polling, notifications, reconciliation, and price snapshots
- API validation, guards, filters, and shared error codes

## Local Setup

### Requirements

- Node.js 20+
- pnpm 9+
- Docker and Docker Compose

### Install dependencies

```bash
pnpm install
```

### Start PostgreSQL and Redis

```bash
docker-compose up postgres redis -d
```

### Configure environment variables

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
cp apps/worker/.env.example apps/worker/.env
```

For local development, update the secrets in `apps/api/.env`. Do not commit real `.env` files.

### Run database migrations and seed data

```bash
pnpm db:migrate
pnpm db:seed
```

### Start the development servers

```bash
pnpm dev
```

Default local URLs:

- Web app: `http://localhost:3000`
- API: `http://localhost:3001`
- API docs: `http://localhost:3001/api/docs`

## Demo Accounts

The seed script creates development accounts for testing the app locally.

| Username | Role | Notes |
|---|---|---|
| `admin` | Admin | Admin dashboard access |
| `alice_gamer` | User | Seller account |
| `bob_trader` | User | Seller account |
| `carol_collector` | User | High-volume seller account |
| `dave_buyer` | User | Buyer account |

The development login route is available at `/auth/login` when running locally.

## Useful Commands

```bash
pnpm dev          # Start all apps
pnpm build        # Build all workspaces
pnpm test         # Run tests
pnpm lint         # Run linting
pnpm typecheck    # Run TypeScript checks
pnpm db:migrate   # Run Prisma migrations
pnpm db:seed      # Seed local data
pnpm db:reset     # Reset local database
```

## Current Limitations

This repository is a portfolio/development prototype, not a live marketplace. Before real production use, the following would need to be completed:

- Real Steam/OpenID integration hardening
- Production payment provider setup and webhook validation
- Actual item transfer integration
- KYC/AML provider integration where legally required
- Security review and penetration testing
- Legal review for marketplace, payment, consumer protection, and digital goods requirements
- Production monitoring, alerting, backup, and incident response setup

## Notes

The code is structured around provider abstractions so local development can run without relying on real payment, inventory, or transfer services. This makes it easier to test the marketplace flow while keeping production integrations replaceable.
