import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as crypto from 'crypto';
import {
  LoanEnquiry,
  LoanStatus,
} from './entities/loan-enquiry.entity';
import { User } from '../user/entities/user.entity';
import { NotificationService } from '../notification/notification.service';
import { NotificationType } from '../notification/entities/user-notification.entity';
import { CreateLoanEnquiryDto } from './dto/create-loan-enquiry.dto';
import { UpdateLoanEnquiryDto } from './dto/update-loan-enquiry.dto';
import { QueryLoanEnquiryDto } from './dto/query-loan-enquiry.dto';

@Injectable()
export class LoanEnquiryService {
  private readonly jwtService = new JwtService();

  constructor(
    @InjectRepository(LoanEnquiry)
    private readonly loanRepository: Repository<LoanEnquiry>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly notificationService: NotificationService,
  ) {}

  private extractOptionalUserId(authHeader?: string): string | undefined {
    if (!authHeader || typeof authHeader !== 'string') return undefined;
    const parts = authHeader.trim().split(' ');
    if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') {
      return undefined;
    }
    try {
      const secret =
        process.env.JWT_USER_SECRET || 'vivah_bandhan_user_secret_jwt_key_2026';
      const payload: any = this.jwtService.verify(parts[1], { secret });
      return payload?.userId || payload?.sub || undefined;
    } catch {
      return undefined;
    }
  }

  private getEncryptionKey(): Buffer {
    const secret =
      process.env.AADHAAR_ENCRYPTION_KEY ||
      process.env.JWT_ADMIN_SECRET ||
      'vivah_bandhan_aadhaar_secret_2026';
    return crypto.createHash('sha256').update(secret).digest();
  }

  private encryptAadhaar(raw: string): string {
    const clean = String(raw).replace(/\D/g, '');
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv(
      'aes-256-gcm',
      this.getEncryptionKey(),
      iv,
    );
    const encrypted = Buffer.concat([
      cipher.update(clean, 'utf8'),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    return `enc:v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
  }

  private decryptAadhaar(stored: string): string {
    if (!stored) return '';
    if (!stored.startsWith('enc:v1:')) return stored;
    try {
      const parts = stored.split(':');
      if (parts.length !== 5) return '';
      const iv = Buffer.from(parts[2], 'hex');
      const tag = Buffer.from(parts[3], 'hex');
      const encrypted = Buffer.from(parts[4], 'hex');
      const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        this.getEncryptionKey(),
        iv,
      );
      decipher.setAuthTag(tag);
      return Buffer.concat([
        decipher.update(encrypted),
        decipher.final(),
      ]).toString('utf8');
    } catch {
      return '';
    }
  }

  private maskAadhaar(stored?: string): string | null {
    if (!stored) return null;
    const plain = this.decryptAadhaar(stored);
    const digits = plain.replace(/\D/g, '');
    if (digits.length < 4) return 'XXXX XXXX XXXX';
    const last4 = digits.slice(-4);
    return `XXXX XXXX ${last4}`;
  }

  /**
   * Helper to strip internal database id and mask Aadhaar in API responses
   */
  private formatEnquiry(enquiry: LoanEnquiry | null): any {
    if (!enquiry) return null;
    const { id, ...rest } = enquiry;
    return {
      ...rest,
      aadhaarNumber: this.maskAadhaar(rest.aadhaarNumber),
    };
  }

  /**
   * Submit a new loan enquiry with instant single-query insert
   */
  async create(dto: CreateLoanEnquiryDto, authHeader?: string): Promise<any> {
    const digits = Math.floor(100000 + Math.random() * 900000);
    const loanId = `LON${digits}`;
    const userId = this.extractOptionalUserId(authHeader);

    const enquiry = this.loanRepository.create({
      ...dto,
      userId,
      aadhaarNumber: this.encryptAadhaar(dto.aadhaarNumber),
      loanId,
      status: dto.status || LoanStatus.NEW,
    });

    try {
      const result = await this.loanRepository.insert(enquiry);
      enquiry.id = result.identifiers[0]?.id;
      enquiry.createdAt = new Date();
      enquiry.updatedAt = new Date();
      return this.formatEnquiry(enquiry);
    } catch (err: any) {
      if (err.code === 'ER_DUP_ENTRY' || err.errno === 1062) {
        // Retry with a fresh random loanId if collision
        const retryDigits = Math.floor(100000 + Math.random() * 900000);
        enquiry.loanId = `LON${retryDigits}`;
        const retryResult = await this.loanRepository.insert(enquiry);
        enquiry.id = retryResult.identifiers[0]?.id;
        enquiry.createdAt = new Date();
        enquiry.updatedAt = new Date();
        return this.formatEnquiry(enquiry);
      }
      throw err;
    }
  }

  /**
   * Retrieve loan enquiries with parallel queries, pagination, search, and status metrics.
   * If pagination (page or limit) is not provided, returns all records.
   */
  async findAll(query: QueryLoanEnquiryDto) {
    const { page, limit, status, search } = query;

    const qb = this.loanRepository.createQueryBuilder('loan');

    if (status) {
      qb.andWhere('loan.status = :status', { status });
    }

    if (search) {
      qb.andWhere(
        '(loan.fullName LIKE :search OR loan.phone LIKE :search OR loan.email LIKE :search OR loan.loanId LIKE :search)',
        { search: `%${search}%` },
      );
    }

    qb.orderBy('loan.createdAt', 'DESC');

    const statusCountsPromise = this.loanRepository
      .createQueryBuilder('loan')
      .select('loan.status', 'status')
      .addSelect('COUNT(loan.id)', 'count')
      .groupBy('loan.status')
      .getRawMany();

    const hasPagination = page !== undefined || limit !== undefined;

    if (hasPagination) {
      const pageNum = Math.max(1, Number(page) || 1);
      const limitNum = Math.max(1, Number(limit) || 10);
      qb.skip((pageNum - 1) * limitNum).take(limitNum);

      const [[data, total], statusCounts] = await Promise.all([
        qb.getManyAndCount(),
        statusCountsPromise,
      ]);

      const counts = {
        totalAssigned: 0,
        totalNew: 0,
        totalCompleted: 0,
      };

      statusCounts.forEach((item) => {
        const count = parseInt(item.count, 10) || 0;
        if (item.status === LoanStatus.ASSIGNED) counts.totalAssigned = count;
        if (item.status === LoanStatus.NEW) counts.totalNew = count;
        if (item.status === LoanStatus.COMPLETED) counts.totalCompleted = count;
      });

      return {
        total,
        totalPages: Math.ceil(total / limitNum),
        currentPage: pageNum,
        limit: limitNum,
        ...counts,
        data: data.map((item) => this.formatEnquiry(item)),
      };
    }

    // Return all records when pagination parameters are not provided
    const [[data, total], statusCounts] = await Promise.all([
      qb.getManyAndCount(),
      statusCountsPromise,
    ]);

    const counts = {
      totalAssigned: 0,
      totalNew: 0,
      totalCompleted: 0,
    };

    statusCounts.forEach((item) => {
      const count = parseInt(item.count, 10) || 0;
      if (item.status === LoanStatus.ASSIGNED) counts.totalAssigned = count;
      if (item.status === LoanStatus.NEW) counts.totalNew = count;
      if (item.status === LoanStatus.COMPLETED) counts.totalCompleted = count;
    });

    return {
      total,
      ...counts,
      data: data.map((item) => this.formatEnquiry(item)),
    };
  }

  /**
   * Retrieve loan enquiries for a specific logged-in user (matched by phone / email)
   */
  async findMyEnquiries(userId: string, query: QueryLoanEnquiryDto) {
    const user = await this.userRepository.findOne({
      where: { userId },
      select: ['userId', 'phone', 'email'],
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const qb = this.loanRepository.createQueryBuilder('loan');
    const cleanPhone = user.phone?.replace(/[^0-9]/g, '').slice(-10);

    if (cleanPhone && user.email) {
      qb.where(
        '(loan.userId = :userId OR loan.phone = :rawPhone OR RIGHT(loan.phone, 10) = :cleanPhone OR LOWER(loan.email) = :email)',
        {
          userId,
          rawPhone: user.phone,
          cleanPhone,
          email: user.email.toLowerCase(),
        },
      );
    } else if (cleanPhone) {
      qb.where(
        '(loan.userId = :userId OR loan.phone = :rawPhone OR RIGHT(loan.phone, 10) = :cleanPhone)',
        {
          userId,
          rawPhone: user.phone,
          cleanPhone,
        },
      );
    } else if (user.email) {
      qb.where('(loan.userId = :userId OR LOWER(loan.email) = :email)', {
        userId,
        email: user.email.toLowerCase(),
      });
    } else {
      qb.where('loan.userId = :userId', { userId });
    }

    if (query.status) {
      qb.andWhere('loan.status = :status', { status: query.status });
    }
    if (query.search) {
      qb.andWhere(
        '(loan.fullName LIKE :search OR loan.loanId LIKE :search OR loan.selectedBank LIKE :search)',
        { search: `%${query.search}%` },
      );
    }

    qb.orderBy('loan.createdAt', 'DESC');
    const rows = await qb.getMany();
    return {
      total: rows.length,
      data: rows.map((item) => this.formatEnquiry(item)),
    };
  }

  /**
   * Internal helper to retrieve a loan enquiry entity by loanId or numeric id
   */
  private async getEntityByLoanId(loanId: string): Promise<LoanEnquiry> {
    const isNum = !isNaN(Number(loanId));
    const enquiry = await this.loanRepository.findOne({
      where: isNum ? [{ loanId }, { id: Number(loanId) }] : { loanId },
    });

    if (!enquiry) {
      throw new NotFoundException('Loan enquiry not found');
    }

    return enquiry;
  }

  /**
   * Retrieve a single loan enquiry by loanId or numeric id (without internal id)
   */
  async findByLoanId(loanId: string): Promise<any> {
    const enquiry = await this.getEntityByLoanId(loanId);
    return this.formatEnquiry(enquiry);
  }

  /**
   * Update loan enquiry details
   */
  async update(loanId: string, dto: UpdateLoanEnquiryDto): Promise<any> {
    const enquiry = await this.getEntityByLoanId(loanId);

    const payload: Partial<LoanEnquiry> = { ...dto };
    if (dto.aadhaarNumber) {
      payload.aadhaarNumber = this.encryptAadhaar(dto.aadhaarNumber);
    }

    Object.assign(enquiry, payload);

    await this.loanRepository.update({ id: enquiry.id }, payload);

    return this.formatEnquiry(enquiry);
  }

  /**
   * Update loan enquiry status
   */
  async updateStatus(loanId: string, status: LoanStatus): Promise<any> {
    const enquiry = await this.getEntityByLoanId(loanId);

    enquiry.status = status;

    await this.loanRepository.update({ id: enquiry.id }, { status });

    // Notify matched user by phone (exact or last 10 digits) or email
    const cleanPhone = enquiry.phone?.replace(/[^0-9]/g, '').slice(-10);
    let matchedUser: User | null = null;

    if (cleanPhone && cleanPhone.length === 10) {
      matchedUser = await this.userRepository
        .createQueryBuilder('u')
        .where('u.phone = :rawPhone OR RIGHT(u.phone, 10) = :cleanPhone', {
          rawPhone: enquiry.phone,
          cleanPhone,
        })
        .getOne();
    }

    if (!matchedUser && enquiry.email) {
      matchedUser = await this.userRepository.findOne({
        where: { email: enquiry.email.toLowerCase() },
      });
    }

    if (matchedUser) {
      await this.notificationService.createNotification({
        userId: matchedUser.userId,
        type: NotificationType.LOAN_STATUS_UPDATED,
        title: 'Bank Loan Status Updated',
        message: `Your marriage loan enquiry (${enquiry.loanId}) status has been updated to "${status}" by Admin.`,
        referenceId: `loan_${enquiry.loanId}_${status}`,
        redirectUrl: '/loan',
      });
    }

    return this.formatEnquiry(enquiry);
  }

  /**
   * Delete a loan enquiry
   */
  async remove(loanId: string): Promise<boolean> {
    const enquiry = await this.getEntityByLoanId(loanId);
    await this.loanRepository.delete({ id: enquiry.id });
    return true;
  }
}
