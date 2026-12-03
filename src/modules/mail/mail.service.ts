import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter;

  constructor(private readonly configService: ConfigService) {
    const host = this.configService.get<string>('smtp.host', 'smtp.gmail.com');
    const port = Number(this.configService.get<number>('smtp.port', 465));
    const user = this.configService.get<string>('smtp.user');
    const pass = this.configService.get<string>('smtp.pass');

    const transportOptions: any = {
      host,
      port,
      secure: port === 465,
      auth: user && pass ? { user, pass } : undefined,
      family: 4, // Enforce IPv4 to bypass ENETUNREACH IPv6 issues on cloud servers like Render
      connectionTimeout: 5000, // 5s connection timeout
      greetingTimeout: 5000,
      socketTimeout: 8000,
      tls: {
        rejectUnauthorized: false,
      },
    };

    this.transporter = nodemailer.createTransport(transportOptions);
  }

  /**
   * Send password reset OTP email
   */
  async sendPasswordResetOtp(toEmail: string, name: string, otp: string): Promise<boolean> {
    const sender = this.configService.get<string>('smtp.user', 'vivahbandhan91@gmail.com');
    const pass = this.configService.get<string>('smtp.pass');

    if (!pass || pass.trim() === '') {
      this.logger.warn(`[MAIL] SMTP_PASS not set. Skipping email dispatch for ${toEmail}. OTP is: ${otp}`);
      return false;
    }

    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 8px;">
        <h2 style="color: #c2185b; text-align: center;">Vivah Bandhan</h2>
        <h3 style="color: #333;">Password Reset Request</h3>
        <p>Hello <strong>${name}</strong>,</p>
        <p>We received a request to reset your password for your Vivah Bandhan Admin account.</p>
        <p>Please use the following 4-digit One-Time Password (OTP) to restore/reset your password:</p>
        <div style="text-align: center; margin: 30px 0;">
          <span style="display: inline-block; font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #c2185b; background-color: #fce4ec; padding: 12px 24px; border-radius: 6px; border: 1px dashed #c2185b;">
            ${otp}
          </span>
        </div>
        <p style="color: #666; font-size: 14px;">
          This OTP is valid for <strong>10 minutes</strong>. If you did not request a password reset, please ignore this email or contact support.
        </p>
        <hr style="border: none; border-top: 1px solid #eaeaea; margin: 20px 0;" />
        <p style="color: #999; font-size: 12px; text-align: center;">
          Vivah Bandhan Matrimonial Services &bull; Automated System
        </p>
      </div>
    `;

    try {
      const info = await this.transporter.sendMail({
        from: `"Vivah Bandhan Support" <${sender}>`,
        to: toEmail,
        subject: 'Vivah Bandhan Admin - Password Reset OTP',
        text: `Your password reset OTP is: ${otp}. Valid for 10 minutes.`,
        html: htmlContent,
      });

      this.logger.log(`Password reset OTP email sent to ${toEmail} (Message ID: ${info.messageId})`);
      return true;
    } catch (error) {
      this.logger.error(`[MAIL] Failed to send password reset email to ${toEmail}: ${error.message}`);
      return false;
    }
  }
}
