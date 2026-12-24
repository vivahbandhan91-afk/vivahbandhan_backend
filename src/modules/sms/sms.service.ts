import { HttpException, HttpStatus, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';

@Injectable()
export class SmsService implements OnModuleInit {
  private readonly logger = new Logger(SmsService.name);
  private readonly OTP_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
  private readonly OTP_MAX_ATTEMPTS = 5;

  private readonly entityId: string;
  private readonly senderId: string;
  private readonly templateId: string;
  private readonly apiUrl: string;
  private readonly apiKey: string;
  private readonly customerId: string;
  private readonly username: string;
  private readonly password: string;
  private readonly messageType: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly dataSource: DataSource,
  ) {
    this.entityId =
      this.configService.get<string>('sms.entityId') ||
      process.env.AIRTEL_SMS_ENTITY_ID ||
      '1001080985528431266';
    this.senderId =
      this.configService.get<string>('sms.senderId') ||
      process.env.AIRTEL_SMS_SENDER_ID ||
      'KLYNUS';
    this.templateId =
      this.configService.get<string>('sms.templateId') ||
      process.env.AIRTEL_SMS_TEMPLATE_ID ||
      '1077534690009028657';
    this.apiUrl =
      this.configService.get<string>('sms.apiUrl') ||
      process.env.AIRTEL_SMS_API_URL ||
      'https://iqsms.airtel.in/api/v1/send-sms';
    this.apiKey =
      this.configService.get<string>('sms.apiKey') ||
      process.env.AIRTEL_SMS_API_KEY ||
      '';
    this.customerId =
      this.configService.get<string>('sms.customerId') ||
      process.env.AIRTEL_SMS_CUSTOMER_ID ||
      '';
    this.username =
      this.configService.get<string>('sms.username') ||
      process.env.AIRTEL_SMS_USERNAME ||
      '';
    this.password =
      this.configService.get<string>('sms.password') ||
      process.env.AIRTEL_SMS_PASSWORD ||
      '';
    this.messageType =
      this.configService.get<string>('sms.messageType') ||
      process.env.AIRTEL_SMS_MESSAGE_TYPE ||
      'SERVICE_IMPLICIT';

    this.logger.log(
      `Airtel DLT SMS Service Initialized [Header: ${this.senderId} | Entity: ${this.entityId} | Template: ${this.templateId}]`,
    );
  }

  async onModuleInit() {
    try {
      await this.dataSource.query(`
        CREATE TABLE IF NOT EXISTS otp_rate_limits (
          phone VARCHAR(150) PRIMARY KEY,
          attempts INT NOT NULL DEFAULT 1,
          windowStart DATETIME NOT NULL
        )
      `);
    } catch (err: any) {
      this.logger.warn(`Could not ensure otp_rate_limits table: ${err.message}`);
    }
  }

  private async enforcePersistentOtpRateLimit(cleanPhone: string): Promise<void> {
    const now = new Date();
    const rows = await this.dataSource.query(
      'SELECT attempts, windowStart FROM otp_rate_limits WHERE phone = ?',
      [cleanPhone],
    );

    if (rows && rows.length > 0) {
      const record = rows[0];
      const windowStart = new Date(record.windowStart);
      const elapsed = now.getTime() - windowStart.getTime();

      if (elapsed < this.OTP_WINDOW_MS) {
        if (Number(record.attempts) >= this.OTP_MAX_ATTEMPTS) {
          throw new HttpException(
            'Too many OTP requests. Please try again after 15 minutes.',
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }
        await this.dataSource.query(
          'UPDATE otp_rate_limits SET attempts = attempts + 1 WHERE phone = ?',
          [cleanPhone],
        );
        return;
      }
    }

    await this.dataSource.query(
      `INSERT INTO otp_rate_limits (phone, attempts, windowStart)
       VALUES (?, 1, ?)
       ON DUPLICATE KEY UPDATE attempts = 1, windowStart = VALUES(windowStart)`,
      [cleanPhone, now],
    );
  }

  /**
   * Format message matching approved DLT Template:
   * "Kalyanutsav: Your OTP is {#num#} valid for {#num#} minutes. Please do not share it with anyone."
   */
  renderOtpMessage(otp: string, validMinutes: number = 5): string {
    return `Kalyanutsav: Your OTP is ${otp} valid for ${validMinutes} minutes. Please do not share it with anyone.`;
  }

  /**
   * Build Authorization header from Airtel IQ Username/Password (Basic Auth) or API Key.
   */
  private getAuthorizationHeader(): string | null {
    if (this.username && this.password) {
      const encoded = Buffer.from(`${this.username}:${this.password}`).toString(
        'base64',
      );
      return `Basic ${encoded}`;
    }

    if (this.apiKey) {
      return this.apiKey.startsWith('Bearer ') ||
        this.apiKey.startsWith('Basic ')
        ? this.apiKey
        : `Basic ${this.apiKey}`;
    }

    return null;
  }

  /**
   * Send OTP via Airtel IQ Commercial Communication / DLT SMS Gateway
   */
  async sendOtp(
    phone: string,
    otp: string,
    validMinutes: number = 5,
  ): Promise<boolean> {
    const cleanPhone = phone?.toString().replace(/[^0-9]/g, '').slice(-10);

    if (!cleanPhone || cleanPhone.length !== 10) {
      this.logger.warn(`Invalid phone number provided for OTP: ${phone}`);
      return false;
    }

    await this.enforcePersistentOtpRateLimit(cleanPhone);

    const message = this.renderOtpMessage(otp, validMinutes);
    const authHeader = this.getAuthorizationHeader();

    // If live Airtel IQ credentials are not yet configured in .env, simulate & log to console
    if (!this.apiUrl || !this.customerId || !authHeader) {
      this.logger.log(
        `[AIRTEL DLT SMS SIMULATED] To: +91${cleanPhone} | Header: ${this.senderId} | Entity: ${this.entityId} | Template: ${this.templateId} | Message: "${message}"`,
      );
      return true;
    }

    // Live Airtel IQ SMS API call (https://iqsms.airtel.in/api/v1/send-sms)
    try {
      this.logger.log(`Dispatching Airtel IQ DLT SMS to +91${cleanPhone}...`);

      const payload = {
        customerId: this.customerId,
        destinationAddress: [`91${cleanPhone}`],
        message: message,
        messageType: this.messageType,
        sourceAddress: this.senderId,
        entityId: this.entityId,
        dltTemplateId: this.templateId,
      };

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        accept: 'application/json',
        Authorization: authHeader,
      };

      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      const rawText = await response.text();
      let responseData: any = rawText;
      try {
        responseData = JSON.parse(rawText);
      } catch {
        // Keep raw text if response is not JSON
      }

      if (!response.ok) {
        this.logger.error(
          `Airtel IQ SMS API Error [${response.status}]: ${JSON.stringify(responseData)}`,
        );
        return false;
      }

      this.logger.log(
        `Airtel IQ SMS Sent successfully to +91${cleanPhone}: ${JSON.stringify(responseData)}`,
      );
      return true;
    } catch (err: any) {
      const causeDetails = err?.cause
        ? ` | cause: ${err.cause.code || ''} ${err.cause.message || ''}${err.cause.errors ? ` (${err.cause.errors.map((e: any) => `${e.code || ''} ${e.message || ''}`).join('; ')})` : ''}`.trim()
        : '';
      this.logger.error(
        `Failed to send Airtel IQ SMS to +91${cleanPhone}: ${err.message}${causeDetails ? ' ' + causeDetails : ''}`,
        err.stack,
      );
      return false;
    }
  }
}
