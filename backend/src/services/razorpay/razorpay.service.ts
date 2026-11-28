import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import Razorpay = require('razorpay');
import { isProduction, safeEqual } from '../../common/security/security.util';

@Injectable()
export class RazorpayService {
  private readonly logger = new Logger(RazorpayService.name);
  private instance: any = null;
  private keyId: string;
  private keySecret: string;
  private webhookSecret: string;
  private isConfigured = false;

  constructor(private readonly configService: ConfigService) {
    this.keyId = this.configService.get<string>('RAZORPAY_KEY_ID') || '';
    this.keySecret = this.configService.get<string>('RAZORPAY_KEY_SECRET') || '';
    this.webhookSecret = this.configService.get<string>('RAZORPAY_WEBHOOK_SECRET') || '';

    if (this.keyId && this.keySecret && !this.keyId.includes('sampleKey')) {
      try {
        this.instance = new Razorpay({
          key_id: this.keyId,
          key_secret: this.keySecret,
        });
        this.isConfigured = true;
        this.logger.log('Razorpay gateway initialized successfully.');
      } catch (err) {
        this.logger.warn(`Failed to initialize Razorpay: ${err.message}`);
      }
    } else if (isProduction()) {
      // Never run payment simulation in production: it would accept any signature.
      throw new Error('RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be set in production.');
    } else {
      this.logger.warn(
        'Razorpay credentials not set. Operating in development simulation mode.',
      );
    }
  }

  isLive(): boolean {
    return this.isConfigured;
  }

  getKeyId(): string {
    return this.keyId;
  }

  async createOrder(
    amountInRupees: number,
    receipt: string,
    notes: Record<string, string> = {},
  ): Promise<{ orderId: string; amount: number; currency: string; keyId: string }> {
    const amountInPaise = Math.round(amountInRupees * 100);

    if (this.isConfigured && this.instance) {
      try {
        const order = await this.instance.orders.create({
          amount: amountInPaise,
          currency: 'INR',
          receipt,
          notes,
        });
        return {
          orderId: order.id,
          amount: order.amount,
          currency: order.currency,
          keyId: this.keyId,
        };
      } catch (err) {
        this.logger.error(`Razorpay order creation failed: ${err.message}`);
        throw err;
      }
    }

    if (isProduction()) {
      throw new Error('Razorpay is not configured.');
    }

    // Development-only mock order
    const mockOrderId = `order_mock_${crypto.randomBytes(8).toString('hex')}`;
    this.logger.log(`Created mock Razorpay order: ${mockOrderId} for ₹${amountInRupees}`);
    return {
      orderId: mockOrderId,
      amount: amountInPaise,
      currency: 'INR',
      keyId: this.keyId,
    };
  }

  verifySignature(
    orderId: string,
    paymentId: string,
    signature: string,
  ): boolean {
    if (!this.isConfigured) {
      // Development simulation only (the constructor refuses to start without keys in production).
      return !isProduction() && Boolean(signature) && String(orderId).startsWith('order_mock_');
    }

    try {
      const generatedSignature = crypto
        .createHmac('sha256', this.keySecret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

      return safeEqual(generatedSignature, signature);
    } catch (err) {
      this.logger.error(`Signature verification failed: ${err.message}`);
      return false;
    }
  }

  verifyWebhookSignature(rawBody: string | Buffer | any, signature: string): boolean {
    if (!this.webhookSecret) {
      this.logger.warn('RAZORPAY_WEBHOOK_SECRET not configured.');
      return false;
    }

    try {
      // The HMAC must be computed over the exact bytes Razorpay sent, never a re-serialized object.
      if (!Buffer.isBuffer(rawBody) && typeof rawBody !== 'string') {
        this.logger.warn('Webhook raw body unavailable; rejecting.');
        return false;
      }
      if (!signature) return false;
      const payloadStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : rawBody;

      const generatedSignature = crypto
        .createHmac('sha256', this.webhookSecret)
        .update(payloadStr)
        .digest('hex');

      return safeEqual(generatedSignature, signature);
    } catch (err) {
      this.logger.error(`Webhook signature verification failed: ${err.message}`);
      return false;
    }
  }
}
