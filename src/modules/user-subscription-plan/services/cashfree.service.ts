import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface CashfreeCustomerDetails {
  customer_id: string;
  customer_name?: string;
  customer_email?: string;
  customer_phone: string;
}

export interface CashfreeCreateOrderOptions {
  order_id: string;
  order_amount: number;
  order_currency?: string;
  customer_details: CashfreeCustomerDetails;
  order_note?: string;
  return_url?: string;
  notify_url?: string;
}

export interface CashfreeOrderResponse {
  cf_order_id?: string;
  order_id: string;
  order_amount: number;
  order_currency: string;
  order_status: 'ACTIVE' | 'PAID' | 'EXPIRED' | 'TERMINATED';
  payment_session_id?: string;
  order_expiry_time?: string;
  customer_details?: CashfreeCustomerDetails;
  order_meta?: any;
  payments?: any[];
  [key: string]: any;
}

@Injectable()
export class CashfreeService {
  private readonly logger = new Logger(CashfreeService.name);
  private readonly appId: string;
  private readonly secretKey: string;
  private readonly apiVersion: string;
  private readonly baseUrl: string;

  constructor(private readonly configService: ConfigService) {
    this.appId =
      this.configService.get<string>('cashfree.appId') ||
      process.env.CASHFREE_APP_ID ||
      '';
    this.secretKey =
      this.configService.get<string>('cashfree.secretKey') ||
      process.env.CASHFREE_SECRET_KEY ||
      '';
    this.apiVersion =
      this.configService.get<string>('cashfree.apiVersion') ||
      process.env.CASHFREE_API_VERSION ||
      '2023-08-01';

    const env =
      this.configService.get<string>('cashfree.env') ||
      process.env.CASHFREE_ENV ||
      'TEST';

    this.baseUrl =
      this.configService.get<string>('cashfree.baseUrl') ||
      (env === 'PROD'
        ? 'https://api.cashfree.com/pg'
        : 'https://sandbox.cashfree.com/pg');

    this.logger.log(
      `Cashfree PG Initialized in [${env}] mode with Base URL: ${this.baseUrl}`,
    );
  }

  /**
   * Helper: Standard Cashfree Headers
   */
  private getHeaders(): Record<string, string> {
    return {
      'x-client-id': this.appId,
      'x-client-secret': this.secretKey,
      'x-api-version': this.apiVersion,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
  }

  /**
   * Create a Cashfree Payment Order
   */
  async createOrder(
    options: CashfreeCreateOrderOptions,
  ): Promise<CashfreeOrderResponse> {
    const url = `${this.baseUrl}/orders`;

    const cleanPhone =
      options.customer_details.customer_phone
        ?.toString()
        .replace(/[^0-9]/g, '')
        .slice(-10) || '9999999999';

    const requestBody: any = {
      order_id: options.order_id,
      order_amount: Number(options.order_amount.toFixed(2)),
      order_currency: options.order_currency || 'INR',
      customer_details: {
        customer_id: options.customer_details.customer_id,
        customer_name: options.customer_details.customer_name || 'Matrimonial User',
        customer_email:
          options.customer_details.customer_email || 'user@vivahbandhan.com',
        customer_phone: cleanPhone,
      },
      order_meta: {
        return_url:
          options.return_url ||
          `https://vivahbandhan.com/payment-status?order_id=${options.order_id}`,
        notify_url: options.notify_url,
      },
      order_note: options.order_note || 'Vivah Bandhan User Subscription',
    };

    try {
      this.logger.log(
        `Creating Cashfree Order: ${options.order_id} | Amount: ₹${options.order_amount}`,
      );

      const response = await fetch(url, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(requestBody),
      });

      const data = await response.json();

      if (!response.ok) {
        this.logger.error(
          `Cashfree Order Creation Failed [HTTP ${response.status}]: ${JSON.stringify(data)}`,
        );
        throw new InternalServerErrorException(
          data?.message || 'Failed to create payment order with Cashfree',
        );
      }

      this.logger.log(
        `Cashfree Order Created Successfully: ${data.order_id} | Session ID: ${data.payment_session_id}`,
      );
      return data as CashfreeOrderResponse;
    } catch (err: any) {
      if (err instanceof InternalServerErrorException) throw err;
      this.logger.error(`Cashfree API Error: ${err.message}`, err.stack);
      throw new InternalServerErrorException(
        `Cashfree Gateway Error: ${err.message}`,
      );
    }
  }

  /**
   * Retrieve Order Status & Details from Cashfree
   */
  async getOrder(orderId: string): Promise<CashfreeOrderResponse> {
    const url = `${this.baseUrl}/orders/${encodeURIComponent(orderId)}`;

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: this.getHeaders(),
      });

      const data = await response.json();

      if (!response.ok) {
        this.logger.error(
          `Cashfree Get Order Failed [${response.status}]: ${JSON.stringify(data)}`,
        );
        throw new InternalServerErrorException(
          data?.message || 'Failed to fetch order status from Cashfree',
        );
      }

      return data as CashfreeOrderResponse;
    } catch (err: any) {
      if (err instanceof InternalServerErrorException) throw err;
      this.logger.error(`Cashfree API Error: ${err.message}`, err.stack);
      throw new InternalServerErrorException(
        `Cashfree Gateway Error: ${err.message}`,
      );
    }
  }

  /**
   * Retrieve Payment Attempts / Transactions for an Order
   */
  async getOrderPayments(orderId: string): Promise<any[]> {
    const url = `${this.baseUrl}/orders/${encodeURIComponent(orderId)}/payments`;

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: this.getHeaders(),
      });

      const data = await response.json();
      if (!response.ok) {
        return [];
      }

      return Array.isArray(data) ? data : [];
    } catch (err: any) {
      this.logger.warn(`Failed to fetch payments for order ${orderId}: ${err.message}`);
      return [];
    }
  }
}
