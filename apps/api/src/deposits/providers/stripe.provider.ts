import { Injectable, Logger } from '@nestjs/common';
import Stripe from 'stripe';
import { PaymentProvider, CreatePaymentIntentParams, PaymentIntentResult, VerifiedWebhookEvent } from './payment-provider.abstract';
import { AppError, ErrorCode } from '@sandmarket/types';

@Injectable()
export class StripePaymentProvider extends PaymentProvider {
  readonly name = 'stripe';
  private readonly logger = new Logger(StripePaymentProvider.name);
  private readonly stripe: Stripe;

  constructor() {
    super();
    this.stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder', {
      apiVersion: '2024-04-10',
      typescript: true,
    });
  }

  getPublishableKey(): string {
    return process.env.STRIPE_PUBLISHABLE_KEY || '';
  }

  async createPaymentIntent(params: CreatePaymentIntentParams): Promise<PaymentIntentResult> {
    try {
      const intent = await this.stripe.paymentIntents.create(
        {
          amount: params.amount,
          currency: params.currency.toLowerCase(),
          metadata: {
            depositId: params.depositId,
            userId: params.userId,
            ...params.metadata,
          },
          automatic_payment_methods: { enabled: true },
        },
        { idempotencyKey: params.idempotencyKey },
      );

      return {
        intentId: intent.id,
        clientSecret: intent.client_secret!,
        provider: this.name,
        amount: intent.amount,
        currency: intent.currency.toUpperCase(),
      };
    } catch (err: any) {
      this.logger.error(`Stripe createPaymentIntent failed: ${err.message}`);
      throw new AppError(ErrorCode.DEPOSIT_FAILED, `Payment setup failed: ${err.message}`, 400);
    }
  }

  async verifyWebhook(payload: Buffer | string, signature: string): Promise<VerifiedWebhookEvent> {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) throw new Error('STRIPE_WEBHOOK_SECRET not configured');

    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(payload, signature, webhookSecret);
    } catch (err: any) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, `Webhook signature invalid: ${err.message}`, 400);
    }

    const result: VerifiedWebhookEvent = { id: event.id, type: event.type };

    if (event.type === 'payment_intent.succeeded' || event.type === 'payment_intent.payment_failed') {
      const pi = event.data.object as Stripe.PaymentIntent;
      result.intentId = pi.id;
      result.amount = pi.amount;
      result.currency = pi.currency.toUpperCase();
      result.status = pi.status;
      result.metadata = pi.metadata as Record<string, string>;
    } else if (event.type === 'charge.dispute.created') {
      const dispute = event.data.object as Stripe.Dispute;
      result.chargeId = dispute.charge as string;
      result.metadata = { disputeId: dispute.id };
    }

    return result;
  }
}
