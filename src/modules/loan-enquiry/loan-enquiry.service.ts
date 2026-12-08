import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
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
  constructor(
    @InjectRepository(LoanEnquiry)
    private readonly loanRepository: Repository<LoanEnquiry>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly notificationService: NotificationService,
  ) {}

  /**
   * Helper to strip internal database id and return public enquiry payload
   */
  private formatEnquiry(enquiry: LoanEnquiry | null): any {
    if (!enquiry) return null;
    const { id, ...rest } = enquiry;
    return rest;
  }

  /**
   * Submit a new loan enquiry with instant single-query insert
   */
  async create(dto: CreateLoanEnquiryDto): Promise<any> {
    const digits = Math.floor(100000 + Math.random() * 900000);
    const loanId = `LON${digits}`;

    const enquiry = this.loanRepository.create({
      ...dto,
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

    Object.assign(enquiry, dto);

    await this.loanRepository.update({ id: enquiry.id }, dto);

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
