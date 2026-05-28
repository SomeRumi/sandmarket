# Deployment Guide

## Prerequisites

- PostgreSQL 16+ database
- Redis 7+
- Node.js 20+ runtime (or Docker)
- Domain with TLS termination (nginx, Cloudflare, ALB)
- Stripe account with webhook configured
- Steam API key

## Environment Setup

### API (`apps/api/.env`)
Copy `.env.example` and fill in all values. Required fields:
- `DATABASE_URL` — PostgreSQL connection string
- `REDIS_URL` — Redis connection string
- `JWT_SECRET`, `JWT_REFRESH_SECRET`, `SESSION_SECRET` — minimum 32 random characters each
- `STEAM_API_KEY`, `STEAM_RETURN_URL`, `STEAM_REALM`
- `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`

Generate secrets:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Web (`apps/web/.env.local`)
```env
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...
NEXT_PUBLIC_APP_URL=https://yourdomain.com
```

## Database

Run migrations against production:
```bash
# From the monorepo root
pnpm db:migrate:deploy
```

Seed is for development only. Do **not** run seed in production.

## Docker Compose (Single Server)

```bash
# Build and start
docker-compose -f docker-compose.yml up -d --build

# View logs
docker-compose logs -f api

# Run migrations
docker-compose exec api pnpm db:migrate:deploy
```

## Stripe Webhook

In the Stripe dashboard, create a webhook endpoint:
- URL: `https://api.yourdomain.com/api/v1/deposits/webhook`
- Events: `payment_intent.succeeded`, `payment_intent.payment_failed`, `charge.dispute.created`

Copy the signing secret to `STRIPE_WEBHOOK_SECRET`.

## Steam OpenID

Set the return URL in your API env:
```env
STEAM_RETURN_URL=https://api.yourdomain.com/api/v1/auth/steam/callback
STEAM_REALM=https://api.yourdomain.com
WEB_URL=https://yourdomain.com
```

Steam redirects back to the API, which redirects to `WEB_URL/auth/callback?accessToken=...`.

## nginx Reverse Proxy

```nginx
server {
    listen 443 ssl http2;
    server_name api.yourdomain.com;

    location / {
        proxy_pass http://localhost:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Raw body for Stripe webhook signature verification
    location /api/v1/deposits/webhook {
        proxy_pass http://localhost:3001;
        proxy_set_header Host $host;
        proxy_request_buffering off;
    }
}
```

## Health Checks

- Liveness: `GET /health` — checks DB connectivity
- Readiness: `GET /health/ready` — always returns 200 if process is up

## Worker

The worker app should run as a separate process/container alongside the API:
```bash
pnpm --filter @sandmarket/worker start
```

It connects to the same database and Redis as the API. Run one instance only (workers use singleton job IDs to prevent duplicate execution).

## Production Checklist

- [ ] All secrets are 32+ random characters
- [ ] `NODE_ENV=production` set
- [ ] Stripe live keys configured (not test keys)
- [ ] Steam API key is production key
- [ ] Database backups enabled
- [ ] TLS termination configured
- [ ] Rate limiting tuned for expected traffic
- [ ] `maintenance_mode` feature flag set to `false`
- [ ] Platform user exists in DB (created by seed or manually)
- [ ] Swagger UI disabled (`NODE_ENV=production` handles this automatically)
- [ ] Log aggregation configured (Datadog, Loki, CloudWatch)
- [ ] Error monitoring configured (Sentry, etc.)
