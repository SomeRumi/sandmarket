import { Injectable } from '@nestjs/common';
import { PaymentProvider, CreatePaymentIntentParams, PaymentIntentResult, VerifiedWebhookEvent } from './payment-provider.abstract';
import { randomUUID } from 'crypto';

/**
 * Mock payment provider for local development and testing.
 * All intents succeed immediately when webhook is simulated.
 */
@Injectable()
export class MockPaymentProvider extends PaymentProvider {
  readonly name = 'mock';

  getPublishableKey(): string {
    return 'pk_test_mock';
  }

  async createPaymentIntent(params: CreatePaymentIntentParams): Promise<PaymentIntentResult> {
    const intentId = `pi_mock_${randomUUID().replace(/-/g, '')}`;
    return {
      intentId,
      clientSecret: `${intentId}_secret_mock`,
      provider: this.name,
      amount: params.amount,
      currency: params.currency,
    };
  }

  async verifyWebhook(payload: Buffer | string, _signature: string): Promise<VerifiedWebhookEvent> {
    const data = JSON.parse(payload.toString()) as Record<string, any>;
    return {
      id: data.id || randomUUID(),
      type: data.type || 'payment_intent.succeeded',
      intentId: data.intentId || data.data?.object?.id,
      amount: data.amount,
      currency: data.currency || 'USD',
      status: 'succeeded',
      metadata: data.metadata,
    };
  }
}
