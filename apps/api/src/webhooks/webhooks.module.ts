import { Module } from '@nestjs/common';

// Webhook routes are handled directly in DepositsController (/deposits/webhook).
// This module exists as a namespace placeholder for future webhook integrations
// (e.g. payout provider callbacks, KYC provider callbacks).
@Module({})
export class WebhooksModule {}
