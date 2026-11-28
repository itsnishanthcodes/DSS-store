import { Injectable, Logger } from '@nestjs/common';
import { maskEmailForLog } from '../../common/security/security.util';

export interface EmailResult {
  messageId: string;
  recipient: string;
  subject: string;
  sentAt: string;
  previewUrl?: string;
}

export interface OrderConfirmationPayload {
  orderNumber: string;
  customerEmail: string;
  customerName: string;
  customerPhone?: string;
  items: Array<{
    title: string;
    size?: string;
    color?: string;
    price: number;
    quantity: number;
    image?: string;
  }>;
  subtotal?: number;
  discount?: number;
  shippingFee?: number;
  totalAmount: number;
  paymentMethod: string;
  shippingAddress: {
    fullName?: string;
    address?: string;
    street?: string;
    city: string;
    state: string;
    pincode: string;
    phone?: string;
  };
}

export interface DispatchNotificationPayload {
  orderNumber: string;
  customerEmail: string;
  customerName: string;
  customerPhone?: string;
  courier?: string;
  awbNumber?: string;
  trackingUrl?: string;
  estimatedDelivery?: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  private getApiKey(): string | undefined {
    return process.env.BREVO_API_KEY;
  }

  private getSenderEmail(): string {
    return process.env.BREVO_SENDER_EMAIL || 'nishanthcoder21@gmail.com';
  }

  private getSenderName(): string {
    return process.env.BREVO_SENDER_NAME || 'DSS Textiles';
  }

  private getFrontendUrl(): string {
    const raw = process.env.FRONTEND_URL || 'http://localhost:5173';
    return raw.split(',')[0].trim();
  }

  /**
   * Send Order Confirmation Email to customer via Brevo API
   */
  async sendOrderConfirmation(order: OrderConfirmationPayload): Promise<EmailResult> {
    const messageId = `msg_conf_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    const subject = `Order Confirmed: ${order.orderNumber} - DSS Textiles`;

    const cleanPhone = (order.customerPhone || order.shippingAddress.phone || '').replace(/\D/g, '').slice(-10);
    const frontendUrl = this.getFrontendUrl();
    const trackingUrl = `${frontendUrl}/track-order?orderNumber=${encodeURIComponent(order.orderNumber)}&phone=${encodeURIComponent(cleanPhone)}`;

    this.logger.log(`📧 Preparing Order Confirmation Email for ${maskEmailForLog(order.customerEmail)} (${order.orderNumber})`);

    const htmlContent = this.buildOrderConfirmationHtml(order, trackingUrl);
    const apiKey = this.getApiKey();

    if (apiKey) {
      try {
        const response = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            'accept': 'application/json',
            'api-key': apiKey,
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            sender: {
              name: this.getSenderName(),
              email: this.getSenderEmail(),
            },
            to: [
              {
                email: order.customerEmail.trim(),
                name: order.customerName?.trim() || 'Valued Customer',
              },
            ],
            subject,
            htmlContent,
          }),
        });

        if (response.ok) {
          const result = await response.json();
          this.logger.log(`✅ [BREVO EMAIL SENT] MessageId: ${result.messageId} to ${maskEmailForLog(order.customerEmail)}`);
          return {
            messageId: result.messageId || messageId,
            recipient: order.customerEmail,
            subject,
            sentAt: new Date().toISOString(),
          };
        } else {
          const errData = await response.text();
          this.logger.error(`❌ [BREVO API ERROR] (${response.status}): ${errData}`);
        }
      } catch (err) {
        this.logger.error(`❌ [BREVO CONNECTION FAILED]: ${err.message}`);
      }
    } else {
      this.logger.warn(`⚠️ BREVO_API_KEY not configured. Order confirmation logged to console only.`);
    }

    return {
      messageId,
      recipient: order.customerEmail,
      subject,
      sentAt: new Date().toISOString(),
    };
  }

  /**
   * Send Order Dispatched Notification Email via Brevo API
   */
  async sendDispatchNotification(order: DispatchNotificationPayload): Promise<EmailResult> {
    const messageId = `msg_disp_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    const subject = `Your DSS Textiles Order ${order.orderNumber} has been dispatched!`;

    const cleanPhone = (order.customerPhone || '').replace(/\D/g, '').slice(-10);
    const frontendUrl = this.getFrontendUrl();
    const trackingUrl = order.trackingUrl || `${frontendUrl}/track-order?orderNumber=${encodeURIComponent(order.orderNumber)}&phone=${encodeURIComponent(cleanPhone)}`;

    this.logger.log(`🚚 Preparing Dispatch Notification for ${maskEmailForLog(order.customerEmail)} (${order.orderNumber})`);

    const htmlContent = this.buildDispatchNotificationHtml(order, trackingUrl);
    const apiKey = this.getApiKey();

    if (apiKey) {
      try {
        const response = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            'accept': 'application/json',
            'api-key': apiKey,
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            sender: {
              name: this.getSenderName(),
              email: this.getSenderEmail(),
            },
            to: [
              {
                email: order.customerEmail.trim(),
                name: order.customerName?.trim() || 'Valued Customer',
              },
            ],
            subject,
            htmlContent,
          }),
        });

        if (response.ok) {
          const result = await response.json();
          this.logger.log(`✅ [BREVO DISPATCH EMAIL SENT] MessageId: ${result.messageId} to ${maskEmailForLog(order.customerEmail)}`);
          return {
            messageId: result.messageId || messageId,
            recipient: order.customerEmail,
            subject,
            sentAt: new Date().toISOString(),
          };
        } else {
          const errData = await response.text();
          this.logger.error(`❌ [BREVO DISPATCH ERROR] (${response.status}): ${errData}`);
        }
      } catch (err) {
        this.logger.error(`❌ [BREVO DISPATCH CONNECTION FAILED]: ${err.message}`);
      }
    }

    return {
      messageId,
      recipient: order.customerEmail,
      subject,
      sentAt: new Date().toISOString(),
    };
  }

  /**
   * High-end, responsive HTML Email Template for Order Confirmation
   */
  private buildOrderConfirmationHtml(order: OrderConfirmationPayload, trackingUrl: string): string {
    const subtotal = order.subtotal ?? order.items.reduce((acc, it) => acc + (Number(it.price) || 0) * (Number(it.quantity) || 1), 0);
    const discount = order.discount ?? 0;
    const shippingFee = order.shippingFee ?? (order.totalAmount > subtotal - discount ? order.totalAmount - (subtotal - discount) : 0);
    const totalAmount = order.totalAmount;
    const paymentLabel = order.paymentMethod?.toLowerCase() === 'cod' ? 'Cash on Delivery (COD)' : 'Prepaid via Razorpay';
    const address = order.shippingAddress.address || order.shippingAddress.street || '';
    const phone = order.customerPhone || order.shippingAddress.phone || '';

    const itemsRows = order.items
      .map((item) => {
        const sizeBadge = item.size ? `<span style="background-color: #f3f4f6; color: #374151; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: bold; margin-right: 6px;">Size: ${item.size}</span>` : '';
        const colorBadge = item.color ? `<span style="background-color: #f3f4f6; color: #374151; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: bold;">${item.color}</span>` : '';
        const itemTotal = (Number(item.price) || 0) * (Number(item.quantity) || 1);

        return `
          <tr style="border-bottom: 1px solid #f3f4f6;">
            <td style="padding: 14px 0; vertical-align: middle;">
              ${item.image ? `<img src="${item.image}" alt="${item.title}" style="width: 54px; height: 64px; object-fit: cover; border-radius: 8px; border: 1px solid #e5e7eb; display: block;" />` : ''}
            </td>
            <td style="padding: 14px 12px; vertical-align: middle;">
              <p style="margin: 0 0 6px 0; font-size: 14px; font-weight: 700; color: #111827; line-height: 1.3;">${item.title}</p>
              <div style="margin: 0;">
                ${sizeBadge}
                ${colorBadge}
              </div>
              <p style="margin: 6px 0 0 0; font-size: 12px; color: #6b7280;">Qty: <strong>${item.quantity}</strong> × ₹${item.price}</p>
            </td>
            <td style="padding: 14px 0; vertical-align: middle; text-align: right; font-size: 14px; font-weight: 800; color: #111827;">
              ₹${itemTotal}
            </td>
          </tr>
        `;
      })
      .join('');

    return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Order Confirmed: ${order.orderNumber} - DSS Textiles</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f8fafc; padding: 30px 15px;">
    <tr>
      <td align="center">
        <!-- Main Container -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; background-color: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;">
          
          <!-- Brand Header -->
          <tr>
            <td style="background-color: #09090b; padding: 28px 32px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 900; letter-spacing: 2px; text-transform: uppercase;">
                DSS TEXTILES
              </h1>
              <p style="margin: 4px 0 0 0; color: #a1a1aa; font-size: 10px; font-weight: 700; letter-spacing: 3px; text-transform: uppercase;">
                SAREES · SILKS · FAMILY CLOTHING
              </p>
            </td>
          </tr>

          <!-- Confirmation Banner -->
          <tr>
            <td style="padding: 32px 32px 24px 32px; text-align: center; background: linear-gradient(180deg, #fef2f2 0%, #ffffff 100%);">
              <div style="display: inline-block; background-color: #fee2e2; border: 1px solid #fecaca; color: #dc2626; padding: 6px 16px; border-radius: 9999px; font-size: 11px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 12px;">
                ✓ Order Confirmed
              </div>
              <h2 style="margin: 0 0 8px 0; color: #0f172a; font-size: 22px; font-weight: 900; letter-spacing: -0.5px;">
                Thank you for your order, ${order.customerName || 'Customer'}!
              </h2>
              <p style="margin: 0; color: #64748b; font-size: 13px; line-height: 1.5;">
                We have received your consignment request and our fulfillment team is preparing it for express dispatch.
              </p>

              <!-- Order Number Badge -->
              <div style="margin-top: 18px; padding: 12px 18px; background-color: #09090b; border-radius: 12px; display: inline-block;">
                <span style="color: #94a3b8; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; margin-right: 8px;">Order Reference:</span>
                <span style="color: #ffffff; font-size: 15px; font-family: monospace; font-weight: 900; letter-spacing: 1px;">${order.orderNumber}</span>
              </div>
            </td>
          </tr>

          <!-- Direct Track Order CTA Button -->
          <tr>
            <td style="padding: 0 32px 28px 32px; text-align: center;">
              <a href="${trackingUrl}" target="_blank" style="display: inline-block; background-color: #dc2626; color: #ffffff; font-size: 13px; font-weight: 900; text-transform: uppercase; letter-spacing: 1.5px; padding: 15px 36px; border-radius: 9999px; text-decoration: none; box-shadow: 0 6px 18px rgba(220, 38, 38, 0.35);">
                Track Your Consignment Now →
              </a>
              <p style="margin: 10px 0 0 0; color: #94a3b8; font-size: 11px;">
                Live GPS delivery timeline, courier allocation & status updates
              </p>
            </td>
          </tr>

          <!-- Items Ordered Section -->
          <tr>
            <td style="padding: 0 32px;">
              <div style="border-top: 1px solid #e2e8f0; padding-top: 24px;">
                <h3 style="margin: 0 0 16px 0; font-size: 13px; font-weight: 900; text-transform: uppercase; letter-spacing: 1px; color: #0f172a;">
                  Order Summary (${order.items.length} ${order.items.length === 1 ? 'item' : 'items'})
                </h3>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  ${itemsRows}
                </table>
              </div>
            </td>
          </tr>

          <!-- Financial Breakdown -->
          <tr>
            <td style="padding: 20px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f8fafc; border-radius: 12px; padding: 16px; border: 1px solid #e2e8f0;">
                <tr>
                  <td style="padding: 4px 0; color: #64748b; font-size: 13px;">Items Subtotal</td>
                  <td style="padding: 4px 0; text-align: right; color: #0f172a; font-size: 13px; font-weight: 700;">₹${subtotal}</td>
                </tr>
                ${
                  discount > 0
                    ? `
                <tr>
                  <td style="padding: 4px 0; color: #16a34a; font-size: 13px; font-weight: 700;">Promotional Discount</td>
                  <td style="padding: 4px 0; text-align: right; color: #16a34a; font-size: 13px; font-weight: 800;">-₹${discount}</td>
                </tr>
                `
                    : ''
                }
                <tr>
                  <td style="padding: 4px 0; color: #64748b; font-size: 13px;">Delivery Fee</td>
                  <td style="padding: 4px 0; text-align: right; color: #0f172a; font-size: 13px; font-weight: 700;">
                    ${shippingFee === 0 ? '<span style="color: #16a34a; font-weight: 800;">FREE</span>' : `₹${shippingFee}`}
                  </td>
                </tr>
                <tr style="border-top: 1px solid #cbd5e1;">
                  <td style="padding: 10px 0 0 0; color: #0f172a; font-size: 15px; font-weight: 900; text-transform: uppercase;">Total Paid / Due</td>
                  <td style="padding: 10px 0 0 0; text-align: right; color: #dc2626; font-size: 18px; font-weight: 900;">₹${totalAmount}</td>
                </tr>
                <tr>
                  <td colspan="2" style="padding-top: 8px;">
                    <span style="display: inline-block; background-color: #e2e8f0; color: #334155; font-size: 10px; font-weight: 800; padding: 3px 8px; border-radius: 6px; text-transform: uppercase;">
                      Payment Mode: ${paymentLabel}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Delivery Address & Logistics Info -->
          <tr>
            <td style="padding: 0 32px 28px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px;">
                <tr>
                  <td>
                    <h4 style="margin: 0 0 6px 0; font-size: 12px; font-weight: 900; text-transform: uppercase; letter-spacing: 1px; color: #0f172a;">
                      📍 Delivery Address
                    </h4>
                    <p style="margin: 0; font-size: 13px; font-weight: 700; color: #1e293b;">${order.customerName}</p>
                    <p style="margin: 3px 0; font-size: 12px; color: #475569; line-height: 1.4;">
                      ${address}, ${order.shippingAddress.city}, ${order.shippingAddress.state} - <strong>${order.shippingAddress.pincode}</strong>
                    </p>
                    ${phone ? `<p style="margin: 3px 0 0 0; font-size: 12px; color: #64748b;">Phone: +91 ${phone}</p>` : ''}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Guarantee Badges -->
          <tr>
            <td style="background-color: #f8fafc; padding: 20px 32px; border-top: 1px solid #e2e8f0; border-bottom: 1px solid #e2e8f0; text-align: center;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="33%" style="text-align: center; padding: 0 4px;">
                    <p style="margin: 0; font-size: 11px; font-weight: 800; color: #0f172a;">100% Combed Cotton</p>
                    <p style="margin: 2px 0 0 0; font-size: 9px; color: #94a3b8;">DSS Textiles, Rasipuram</p>
                  </td>
                  <td width="33%" style="text-align: center; padding: 0 4px; border-left: 1px solid #e2e8f0; border-right: 1px solid #e2e8f0;">
                    <p style="margin: 0; font-size: 11px; font-weight: 800; color: #0f172a;">Express Dispatch</p>
                    <p style="margin: 2px 0 0 0; font-size: 9px; color: #94a3b8;">Central Fulfillment Hub</p>
                  </td>
                  <td width="33%" style="text-align: center; padding: 0 4px;">
                    <p style="margin: 0; font-size: 11px; font-weight: 800; color: #0f172a;">7-Day Easy Exchange</p>
                    <p style="margin: 2px 0 0 0; font-size: 9px; color: #94a3b8;">Doorstep Pickup</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 28px 32px; text-align: center; background-color: #09090b; color: #71717a;">
              <p style="margin: 0 0 8px 0; font-size: 12px; color: #a1a1aa; font-weight: 600;">
                Have questions or need assistance with your delivery?
              </p>
              <p style="margin: 0 0 16px 0; font-size: 12px;">
                Email our support team at <a href="mailto:support@dsstextiles.in" style="color: #ffffff; text-decoration: underline;">support@dsstextiles.in</a>
              </p>
              <div style="border-top: 1px solid #27272a; padding-top: 16px;">
                <p style="margin: 0; font-size: 11px; color: #71717a;">
                  © ${new Date().getFullYear()} DSS Textiles Central Hub. All rights reserved.
                </p>
                <p style="margin: 4px 0 0 0; font-size: 10px; color: #52525b;">
                  This is an automated transactional order receipt. Please keep it for your records.
                </p>
              </div>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;
  }

  /**
   * HTML Email Template for Dispatch Notification
   */
  private buildDispatchNotificationHtml(order: DispatchNotificationPayload, trackingUrl: string): string {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Order Dispatched: ${order.orderNumber} - DSS Textiles</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding: 30px 15px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; background-color: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;">
          <tr>
            <td style="background-color: #09090b; padding: 28px 32px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 900; letter-spacing: 2px;">DSS TEXTILES</h1>
            </td>
          </tr>
          <tr>
            <td style="padding: 32px; text-align: center;">
              <h2 style="margin: 0 0 8px 0; color: #0f172a; font-size: 22px; font-weight: 900;">Your Order is On Its Way!</h2>
              <p style="margin: 0 0 20px 0; color: #64748b; font-size: 13px;">
                Order <strong>${order.orderNumber}</strong> has been handed over to <strong>${order.courier || 'Express Courier'}</strong>.
              </p>
              ${order.awbNumber ? `<p style="font-family: monospace; font-size: 14px; font-weight: 700; color: #0f172a; margin: 0 0 20px 0;">AWB / Tracking No: ${order.awbNumber}</p>` : ''}
              <a href="${trackingUrl}" target="_blank" style="display: inline-block; background-color: #dc2626; color: #ffffff; font-size: 13px; font-weight: 900; text-transform: uppercase; letter-spacing: 1.5px; padding: 15px 36px; border-radius: 9999px; text-decoration: none;">
                Live Consignment Tracking →
              </a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;
  }
}
