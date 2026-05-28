import { z } from 'zod';

// ── API env schema ────────────────────────────────────────────────────────────

export const apiEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3001),

  // Database
  DATABASE_URL: z.string().url(),

  // Redis
  REDIS_URL: z.string().url(),

  // Auth / JWT
  JWT_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),

  // Session
  SESSION_SECRET: z.string().min(32),

  // Steam
  STEAM_API_KEY: z.string().min(1),
  STEAM_RETURN_URL: z.string().url(),
  STEAM_REALM: z.string().url(),

  // Stripe
  STRIPE_SECRET_KEY: z.string().startsWith('sk_'),
  STRIPE_WEBHOOK_SECRET: z.string().startsWith('whsec_'),
  STRIPE_PUBLISHABLE_KEY: z.string().startsWith('pk_'),

  // Platform config
  PLATFORM_FEE_RATE: z.coerce.number().min(0).max(1).default(0.02),
  MIN_DEPOSIT_USD_CENTS: z.coerce.number().int().positive().default(500),
  MAX_DEPOSIT_USD_CENTS: z.coerce.number().int().positive().default(500000),
  MIN_WITHDRAWAL_USD_CENTS: z.coerce.number().int().positive().default(1000),
  MAX_WITHDRAWAL_USD_CENTS: z.coerce.number().int().positive().default(200000),

  // S3 / Object storage
  S3_ENDPOINT: z.string().url().optional(),
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().default('us-east-1'),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),

  // App URLs
  API_URL: z.string().url().default('http://localhost:3001'),
  WEB_URL: z.string().url().default('http://localhost:3000'),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),

  // Email (optional for dev)
  SENDGRID_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().email().default('noreply@example.com'),

  // Feature flags
  MAINTENANCE_MODE: z.coerce.boolean().default(false),
});

export type ApiEnv = z.infer<typeof apiEnvSchema>;

// ── Web env schema ─────────────────────────────────────────────────────────────

export const webEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  NEXT_PUBLIC_API_URL: z.string().url().default('http://localhost:3001'),
  NEXT_PUBLIC_WS_URL: z.string().default('ws://localhost:3001'),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().startsWith('pk_'),
  NEXT_PUBLIC_APP_URL: z.string().url().default('http://localhost:3000'),
});

export type WebEnv = z.infer<typeof webEnvSchema>;

// ── Validation helpers ─────────────────────────────────────────────────────────

export function validateEnv<T>(schema: z.ZodSchema<T>, env: NodeJS.ProcessEnv = process.env): T {
  const result = schema.safeParse(env);
  if (!result.success) {
    const errors = result.error.flatten().fieldErrors;
    const messages = Object.entries(errors as Record<string, string[] | undefined>)
      .map(([k, v]) => `  ${k}: ${v?.join(', ')}`)
      .join('\n');
    throw new Error(`❌ Invalid environment variables:\n${messages}`);
  }
  return result.data;
}
