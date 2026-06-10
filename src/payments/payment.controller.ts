import { Controller, Post, Headers, Req, Logger } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import { Request } from 'express';
import { ConfigService } from '@nestjs/config';
import { PaymentService } from './payment.service';
import Stripe from 'stripe';

@Controller('webhooks')
export class PaymentController {
  private readonly logger = new Logger(PaymentController.name);
  private stripe: any;

  constructor(
    private config: ConfigService,
    private paymentService: PaymentService,
  ) {
    const secretKey = this.config.get<string>('STRIPE_SECRET_KEY');
    if (secretKey) {
      this.stripe = new Stripe(secretKey, { apiVersion: '2026-05-27.dahlia' as any });
    }
  }

  @Post('stripe')
  async handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string,
  ): Promise<{ received: boolean }> {
    const webhookSecret = this.config.get<string>('STRIPE_WEBHOOK_SECRET');
    if (!webhookSecret || !this.stripe) {
      this.logger.warn('Stripe webhook secret or client not configured');
      return { received: true };
    }

    let event: any;
    try {
      event = this.stripe.webhooks.constructEvent(
        req.rawBody,
        signature,
        webhookSecret,
      );
    } catch (err: any) {
      this.logger.error(`Webhook signature verification failed: ${err.message}`);
      throw err;
    }

    await this.paymentService.handleWebhookEvent(event);
    return { received: true };
  }
}
