import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  GeneralEnquiry,
  GeneralEnquiryStatus,
} from './entities/general-enquiry.entity';
import { CreateGeneralEnquiryDto } from './dto/create-general-enquiry.dto';
import { UpdateGeneralEnquiryStatusDto } from './dto/update-general-enquiry-status.dto';
import { QueryGeneralEnquiryDto } from './dto/query-general-enquiry.dto';

@Injectable()
export class GeneralEnquiryService implements OnModuleInit {
  private readonly logger = new Logger(GeneralEnquiryService.name);

  constructor(
    @InjectRepository(GeneralEnquiry)
    private readonly enquiryRepository: Repository<GeneralEnquiry>,
    private readonly dataSource: DataSource,
  ) {}

  async onModuleInit() {
    await this.ensureTablesAndColumns();
  }

  /**
   * Auto-heals MySQL schema by creating the general_enquiries table if it doesn't already exist.
   */
  async ensureTablesAndColumns(): Promise<void> {
    try {
      await this.dataSource.query(`
        CREATE TABLE IF NOT EXISTS general_enquiries (
          id INT AUTO_INCREMENT PRIMARY KEY,
          enquiryId VARCHAR(50) NOT NULL UNIQUE,
          name VARCHAR(100) NOT NULL,
          role VARCHAR(50) NULL,
          phone VARCHAR(20) NOT NULL,
          email VARCHAR(150) NULL,
          message TEXT NOT NULL,
          status ENUM('PENDING', 'CONTACTED', 'RESOLVED', 'CLOSED') NOT NULL DEFAULT 'PENDING',
          adminNotes TEXT NULL,
          createdAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
          updatedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
          INDEX idx_gen_enq_status (status),
          INDEX idx_gen_enq_created (createdAt),
          INDEX idx_gen_enq_phone (phone),
          INDEX idx_gen_enq_email (email)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      const roleCols = await this.dataSource.query(
        `SHOW COLUMNS FROM general_enquiries LIKE 'role'`,
      );
      if (!roleCols || roleCols.length === 0) {
        await this.dataSource.query(
          `ALTER TABLE general_enquiries ADD COLUMN role VARCHAR(50) NULL AFTER name`,
        );
        this.logger.log('Added missing `role` column to `general_enquiries`.');
      }
      this.logger.log('general_enquiries table verified/created successfully.');
    } catch (err: any) {
      this.logger.warn(`Auto-healing general_enquiries notice: ${err.message}`);
    }
  }

  /**
   * Submit a new general enquiry (Public / User)
   */
  async create(dto: CreateGeneralEnquiryDto): Promise<GeneralEnquiry> {
    const rawMessage = (dto.message || dto.massage || '').trim();
    if (!rawMessage) {
      throw new BadRequestException('Message is required');
    }

    const digits = Math.floor(100000 + Math.random() * 900000);
    const enquiryId = `GEN${digits}`;

    const enquiry = this.enquiryRepository.create({
      enquiryId,
      name: dto.name.trim(),
      role: dto.role?.trim() || undefined,
      phone: dto.phone.trim(),
      email: dto.email?.trim() || undefined,
      message: rawMessage,
      status: GeneralEnquiryStatus.PENDING,
    });

    try {
      const saved = await this.enquiryRepository.save(enquiry);
      this.logger.log(`General enquiry created with ID: ${saved.enquiryId} (${saved.name})`);
      return saved;
    } catch (err: any) {
      if (err.code === 'ER_DUP_ENTRY' || err.errno === 1062) {
        // Retry with timestamp suffix on random collision
        enquiry.enquiryId = `GEN${Date.now().toString().slice(-6)}`;
        return await this.enquiryRepository.save(enquiry);
      }
      throw err;
    }
  }

  /**
   * Get all general enquiries with pagination, filters, and status summary (Admin)
   */
  async findAll(query: QueryGeneralEnquiryDto): Promise<any> {
    const page = query.page && query.page > 0 ? Number(query.page) : 1;
    const limit = query.limit && query.limit > 0 ? Number(query.limit) : 20;
    const skip = (page - 1) * limit;

    const qb = this.enquiryRepository.createQueryBuilder('enq');

    if (query.status) {
      qb.andWhere('enq.status = :status', { status: query.status });
    }

    if (query.search && query.search.trim()) {
      const searchTerm = `%${query.search.trim()}%`;
      qb.andWhere(
        '(enq.name LIKE :searchTerm OR enq.phone LIKE :searchTerm OR enq.email LIKE :searchTerm OR enq.message LIKE :searchTerm OR enq.enquiryId LIKE :searchTerm)',
        { searchTerm },
      );
    }

    qb.orderBy('enq.createdAt', 'DESC').skip(skip).take(limit);

    const [[items, total], pendingCount, contactedCount, resolvedCount, closedCount] =
      await Promise.all([
        qb.getManyAndCount(),
        this.enquiryRepository.count({ where: { status: GeneralEnquiryStatus.PENDING } }),
        this.enquiryRepository.count({ where: { status: GeneralEnquiryStatus.CONTACTED } }),
        this.enquiryRepository.count({ where: { status: GeneralEnquiryStatus.RESOLVED } }),
        this.enquiryRepository.count({ where: { status: GeneralEnquiryStatus.CLOSED } }),
      ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      summary: {
        total,
        pending: pendingCount,
        contacted: contactedCount,
        resolved: resolvedCount,
        closed: closedCount,
      },
    };
  }

  /**
   * Find a single general enquiry by numeric id or enquiryId string
   */
  async findById(idOrEnquiryId: string | number): Promise<GeneralEnquiry> {
    const isNumeric =
      typeof idOrEnquiryId === 'number' || /^\d+$/.test(String(idOrEnquiryId));

    const enquiry = await this.enquiryRepository.findOne({
      where: isNumeric
        ? { id: Number(idOrEnquiryId) }
        : { enquiryId: String(idOrEnquiryId) },
    });

    if (!enquiry) {
      throw new NotFoundException(`General enquiry '${idOrEnquiryId}' not found`);
    }

    return enquiry;
  }

  /**
   * Update enquiry status and optional admin notes (Admin)
   */
  async updateStatus(
    idOrEnquiryId: string | number,
    dto: UpdateGeneralEnquiryStatusDto,
  ): Promise<GeneralEnquiry> {
    const enquiry = await this.findById(idOrEnquiryId);

    enquiry.status = dto.status;
    if (dto.adminNotes !== undefined) {
      enquiry.adminNotes = dto.adminNotes.trim();
    }

    return await this.enquiryRepository.save(enquiry);
  }

  /**
   * Delete an enquiry by ID (Admin)
   */
  async remove(idOrEnquiryId: string | number): Promise<{ message: string }> {
    const enquiry = await this.findById(idOrEnquiryId);
    await this.enquiryRepository.remove(enquiry);
    return {
      message: `General enquiry ${enquiry.enquiryId} deleted successfully`,
    };
  }
}
