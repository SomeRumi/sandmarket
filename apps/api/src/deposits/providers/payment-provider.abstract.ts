import { Cents } from '@sandmarket/types';

export interface CreatePaymentIntentParams {
  amount: Cents;
  currency: string;
  userId: string;
  depositId: string;
  idempotencyKey: string;
  metadata?: Record<string, string>;
}

export interface PaymentIntentResult {
  intentId: string;
  clientSecret: string;
  provider: string;
  amount: Cents;
  currency: string;
}

export interface WebhookEvent {
  id: string;
  type: string;
  data: Record<string, unknown>;
}

export interface VerifiedWebhookEvent {
  id: string;
  type: string;
  intentId?: string;
  chargeId?: string;
  amount?: Cents;
  currency?: string;
  status?: string;
  metadata?: Record<string, string>;
}

export abstract class PaymentProvider {
  abstract readonly name: string;

  abstract createPaymentIntent(params: CreatePaymentIntentParams): Promise<PaymentIntentResult>;
  abstract verifyWebhook(payload: Buffer | string, signature: string): Promise<VerifiedWebhookEvent>;
  abstract getPublishableKey(): string;
}
