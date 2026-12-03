import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Like, Repository } from 'typeorm';
import {
  VendorEnquiry,
  VendorEnquiryStatus,
} from './entities/vendor-enquiry.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { User } from '../user/entities/user.entity';
import { VendorSubscriptionPlanService } from '../vendor-subscription-plan/vendor-subscription-plan.service';
import { CreateVendorEnquiryDto } from './dto/create-vendor-enquiry.dto';
import { UpdateVendorEnquiryStatusDto } from './dto/update-vendor-enquiry-status.dto';
import {
  AdminQueryVendorEnquiryDto,
  QueryVendorEnquiryDto,
} from './dto/query-vendor-enquiry.dto';

@Injectable()
export class VendorEnquiryService implements OnModuleInit {
  private readonly logger = new Logger(VendorEnquiryService.name);

  constructor(
    @InjectRepository(VendorEnquiry)
    private readonly enquiryRepository: Repository<VendorEnquiry>,
    @InjectRepository(Vendor)
    private readonly vendorRepository: Repository<Vendor>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly subscriptionPlanService: VendorSubscriptionPlanService,
    private readonly dataSource: DataSource,
  ) {}

  async onModuleInit() {
    await this.ensureTablesAndColumns();
  }

  /**
   * Auto-heals MySQL schema by creating vendor_enquiries table if it doesn't exist
   */
  async ensureTablesAndColumns(): Promise<void> {
    try {
      await this.dataSource.query(`
        CREATE TABLE IF NOT EXISTS vendor_enquiries (
          id INT AUTO_INCREMENT PRIMARY KEY,
          enquiryId VARCHAR(50) NOT NULL UNIQUE,
          vendorId VARCHAR(30) NOT NULL,
          userId VARCHAR(30) NULL,
          fullName VARCHAR(100) NOT NULL,
          mobileNumber VARCHAR(20) NOT NULL,
          email VARCHAR(150) NULL,
          eventDate VARCHAR(50) NOT NULL,
          message TEXT NULL,
          status ENUM('PENDING', 'VIEWED', 'CONTACTED', 'CONVERTED', 'CLOSED', 'ARCHIVED') NOT NULL DEFAULT 'PENDING',
          isDirectDelivered TINYINT(1) NOT NULL DEFAULT 0,
          vendorNotes TEXT NULL,
          createdAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
          updatedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
          INDEX idx_vendor_enq_vendor (vendorId),
          INDEX idx_vendor_enq_user (userId),
          INDEX idx_vendor_enq_status (vendorId, status),
          INDEX idx_vendor_enq_created (vendorId, createdAt)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      this.logger.log('vendor_enquiries table verified/created successfully.');
    } catch (err: any) {
      this.logger.warn(`Auto-healing vendor_enquiries notice: ${err.message}`);
    }
  }

  // =========================================================================
  // 1. SUBMIT CUSTOMER ENQUIRY (USER AUTHENTICATED)
  // =========================================================================

  /**
   * Submit a direct customer enquiry for a vendor (Authenticated Matrimonial User).
   * Automatically extracts and saves the logged-in user's userId.
   * Checks whether the target vendor has "receiveDirectEnquiries": true (Prime Plan).
   */
  async createEnquiry(
    userId: string,
    dto: CreateVendorEnquiryDto,
  ): Promise<any> {
    if (!userId) {
      throw new BadRequestException('User authentication is required to submit an enquiry');
    }

    // 1. Fetch logged-in user
    const user = await this.userRepository.findOne({
      where: { userId },
    });
    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found`);
    }

    // 2. Fetch target vendor
    const vendor = await this.vendorRepository.findOne({
      where: { vendorId: dto.vendorId },
    });
    if (!vendor) {
      throw new NotFoundException(`Vendor with ID ${dto.vendorId} not found`);
    }

    // 3. Check if the vendor has receiveDirectEnquiries: true on their active subscription
    const sub = await this.subscriptionPlanService.getActiveSubscription(
      dto.vendorId,
    );
    const canReceiveDirectEnquiries =
      sub?.benefits?.receiveDirectEnquiries === true;

    // 4. Resolve customer contact details (body overrides user profile defaults)
    const userFullName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'Valued User';
    const fullName = dto.fullName?.trim() || userFullName;
    const mobileNumber = dto.mobileNumber?.trim() || user.phone;
    const email = dto.email?.trim() || user.email || null;

    if (!mobileNumber) {
      throw new BadRequestException('Customer mobile phone number is required');
    }

    const enquiryId = `VEN_ENQ_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;

    const enquiry = this.enquiryRepository.create({
      enquiryId,
      vendorId: dto.vendorId,
      userId: user.userId, // Explicitly saved in DB
      fullName,
      mobileNumber,
      email,
      eventDate: dto.eventDate.trim(),
      message: dto.message?.trim() || null,
      status: VendorEnquiryStatus.PENDING,
      isDirectDelivered: canReceiveDirectEnquiries,
    });

    const saved = await this.enquiryRepository.save(enquiry);

    this.logger.log(
      `Customer Enquiry created [${enquiryId}] by User [${user.userId}] for Vendor [${dto.vendorId}] | Direct Delivered: ${canReceiveDirectEnquiries}`,
    );

    return {
      message: canReceiveDirectEnquiries
        ? 'Your enquiry has been delivered directly to the vendor successfully!'
        : 'Your enquiry has been submitted successfully! The vendor will review it.',
      directDelivery: canReceiveDirectEnquiries,
      enquiryId: saved.enquiryId,
      data: {
        enquiryId: saved.enquiryId,
        vendorId: saved.vendorId,
        vendorName: vendor.businessName || vendor.name,
        userId: saved.userId,
        fullName: saved.fullName,
        mobileNumber: saved.mobileNumber,
        eventDate: saved.eventDate,
        message: saved.message,
        createdAt: saved.createdAt,
      },
    };
  }

  // =========================================================================
  // 2. USER: GET MY SENT ENQUIRIES
  // =========================================================================

  /**
   * Retrieve all vendor enquiries submitted by the logged-in matrimonial user
   */
  async getUserSentEnquiries(
    userId: string,
    query: QueryVendorEnquiryDto,
  ): Promise<any> {
    if (!userId) {
      throw new BadRequestException('userId is required');
    }

    const page = query.page && query.page > 0 ? Number(query.page) : 1;
    const limit = query.limit && query.limit > 0 ? Number(query.limit) : 20;
    const skip = (page - 1) * limit;

    const qb = this.enquiryRepository.createQueryBuilder('enq');
    qb.where('enq.userId = :userId', { userId });

    if (query.status) {
      qb.andWhere('enq.status = :status', { status: query.status });
    }

    qb.orderBy('enq.createdAt', 'DESC').skip(skip).take(limit);

    const [enquiries, total] = await qb.getManyAndCount();

    // Enrich enquiries with vendor info
    const vendorIds = [...new Set(enquiries.map((e) => e.vendorId))];
    let vendorMap = new Map<string, any>();

    if (vendorIds.length > 0) {
      const vendors = await this.vendorRepository
        .createQueryBuilder('v')
        .where('v.vendorId IN (:...vendorIds)', { vendorIds })
        .getMany();

      for (const v of vendors) {
        vendorMap.set(v.vendorId, {
          vendorId: v.vendorId,
          businessName: v.businessName,
          name: v.name,
          business_type: v.business_type,
          city: v.city,
          phone: v.phone,
          profileImage: v.profileImage,
        });
      }
    }

    const enriched = enquiries.map((enq) => ({
      ...enq,
      vendor: vendorMap.get(enq.vendorId) || null,
    }));

    return {
      message: 'User sent enquiries retrieved successfully',
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      data: enriched,
    };
  }

  // =========================================================================
  // 3. VENDOR GET MY ENQUIRIES (WITH PRIME BENEFIT CHECK)
  // =========================================================================

  /**
   * Retrieve customer enquiries for the logged-in vendor.
   * If "receiveDirectEnquiries": false (Free Basic Plan), returns locked state with upgrade message.
   * If "receiveDirectEnquiries": true (Prime Plan), returns full customer enquiry leads.
   */
  async getVendorEnquiries(
    vendorId: string,
    query: QueryVendorEnquiryDto,
  ): Promise<any> {
    if (!vendorId) {
      throw new BadRequestException('vendorId is required');
    }

    // Check vendor active subscription benefits
    const sub = await this.subscriptionPlanService.getActiveSubscription(
      vendorId,
    );
    const canReceiveDirectEnquiries =
      sub?.benefits?.receiveDirectEnquiries === true;

    // Get total count of customer enquiries received
    const totalEnquiriesCount = await this.enquiryRepository.count({
      where: { vendorId },
    });

    const deliveredEnquiriesCount = await this.enquiryRepository.count({
      where: { vendorId, isDirectDelivered: true },
    });

    // -----------------------------------------------------------------------
    // FREE BASIC PLAN VENDOR: receiveDirectEnquiries === false AND no past delivered leads
    // -----------------------------------------------------------------------
    if (!canReceiveDirectEnquiries && deliveredEnquiriesCount === 0) {
      return {
        canReceiveDirectEnquiries: false,
        isPrime: false,
        planName: sub?.planName || 'Basic Plan',
        message:
          'Direct customer enquiries are locked on the Free Basic Plan. Please upgrade to the Prime Plan (₹499/month) to unlock and receive direct customer enquiries with phone numbers & event dates.',
        upgradeUrl: '/api/vendor/subscription/purchase',
        totalEnquiriesCount: totalEnquiriesCount,
        data: [],
      };
    }

    // -----------------------------------------------------------------------
    // PRIME PLAN OR EXPIRED VENDOR WITH PREVIOUS DELIVERED LEADS:
    // (If subscription expired: new enquiries don't arrive, but old delivered leads stay!)
    // -----------------------------------------------------------------------
    const page = query.page && query.page > 0 ? Number(query.page) : 1;
    const limit = query.limit && query.limit > 0 ? Number(query.limit) : 20;
    const skip = (page - 1) * limit;

    const qb = this.enquiryRepository.createQueryBuilder('enq');
    qb.where('enq.vendorId = :vendorId', { vendorId });

    // If subscription is not active (expired), only show delivered enquiries (purane wale)
    if (!canReceiveDirectEnquiries) {
      qb.andWhere('enq.isDirectDelivered = 1');
    }

    if (query.status) {
      qb.andWhere('enq.status = :status', { status: query.status });
    }

    if (query.search && query.search.trim()) {
      const searchTerm = `%${query.search.trim()}%`;
      qb.andWhere(
        '(enq.fullName LIKE :searchTerm OR enq.mobileNumber LIKE :searchTerm OR enq.message LIKE :searchTerm OR enq.enquiryId LIKE :searchTerm OR enq.userId LIKE :searchTerm)',
        { searchTerm },
      );
    }

    qb.orderBy('enq.createdAt', 'DESC').skip(skip).take(limit);

    const [enquiries, total] = await qb.getManyAndCount();

    const lockedNewCount = totalEnquiriesCount - deliveredEnquiriesCount;

    return {
      canReceiveDirectEnquiries,
      isPrime: canReceiveDirectEnquiries,
      planName: sub?.planName || (canReceiveDirectEnquiries ? 'Prime Plan' : 'Basic Plan'),
      isSubscriptionExpired: !canReceiveDirectEnquiries && deliveredEnquiriesCount > 0,
      message: canReceiveDirectEnquiries
        ? 'Vendor enquiries retrieved successfully'
        : 'Your Prime subscription has ended. New enquiries are locked, but your previously received enquiries remain available below.',
      upgradeUrl: !canReceiveDirectEnquiries ? '/api/vendor/subscription/purchase' : undefined,
      lockedNewEnquiriesCount: lockedNewCount > 0 ? lockedNewCount : 0,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      data: enquiries,
    };
  }

  // =========================================================================
  // 4. VENDOR GET SINGLE ENQUIRY DETAIL
  // =========================================================================

  /**
   * Retrieve full details of a single customer enquiry for the logged-in vendor.
   */
  async getSingleEnquiry(
    vendorId: string,
    idOrEnquiryId: string | number,
  ): Promise<any> {
    const sub = await this.subscriptionPlanService.getActiveSubscription(
      vendorId,
    );
    const canReceiveDirectEnquiries =
      sub?.benefits?.receiveDirectEnquiries === true;

    const isNumeric =
      typeof idOrEnquiryId === 'number' || /^\d+$/.test(String(idOrEnquiryId));

    const enquiry = await this.enquiryRepository.findOne({
      where: isNumeric
        ? { id: Number(idOrEnquiryId), vendorId }
        : { enquiryId: String(idOrEnquiryId), vendorId },
    });

    if (!enquiry) {
      throw new NotFoundException('Customer enquiry not found');
    }

    // Access check:
    // If vendor doesn't have active Prime AND this enquiry was not delivered during active Prime
    if (!canReceiveDirectEnquiries && !enquiry.isDirectDelivered) {
      throw new ForbiddenException(
        'Direct customer enquiries are locked on the Free Basic Plan. Please upgrade to the Prime Plan (₹499/month) to view customer contact details.',
      );
    }

    // Auto mark status as VIEWED if it was PENDING
    if (enquiry.status === VendorEnquiryStatus.PENDING) {
      enquiry.status = VendorEnquiryStatus.VIEWED;
      await this.enquiryRepository.save(enquiry);
    }

    return {
      message: 'Enquiry details retrieved successfully',
      data: enquiry,
    };
  }

  // =========================================================================
  // 5. VENDOR UPDATE ENQUIRY STATUS & NOTES
  // =========================================================================

  /**
   * Update lead lifecycle status (e.g. CONTACTED, CONVERTED, CLOSED)
   */
  async updateEnquiryStatus(
    vendorId: string,
    idOrEnquiryId: string | number,
    dto: UpdateVendorEnquiryStatusDto,
  ): Promise<any> {
    const sub = await this.subscriptionPlanService.getActiveSubscription(
      vendorId,
    );
    const canReceiveDirectEnquiries =
      sub?.benefits?.receiveDirectEnquiries === true;

    const isNumeric =
      typeof idOrEnquiryId === 'number' || /^\d+$/.test(String(idOrEnquiryId));

    const enquiry = await this.enquiryRepository.findOne({
      where: isNumeric
        ? { id: Number(idOrEnquiryId), vendorId }
        : { enquiryId: String(idOrEnquiryId), vendorId },
    });

    if (!enquiry) {
      throw new NotFoundException('Customer enquiry not found');
    }

    // Permission check:
    // If vendor has no active Prime AND this enquiry was not delivered during active Prime
    if (!canReceiveDirectEnquiries && !enquiry.isDirectDelivered) {
      throw new ForbiddenException(
        'Managing direct customer enquiries requires an active Prime Plan.',
      );
    }

    if (dto.status) {
      enquiry.status = dto.status;
    }
    if (dto.vendorNotes !== undefined) {
      enquiry.vendorNotes = dto.vendorNotes;
    }

    const saved = await this.enquiryRepository.save(enquiry);

    return {
      message: 'Enquiry status updated successfully',
      data: saved,
    };
  }


  // =========================================================================
  // 6. VENDOR ENQUIRY STATISTICS / SUMMARY
  // =========================================================================

  /**
   * Get summary counts of leads received by the vendor
   */
  async getVendorEnquiryStats(vendorId: string): Promise<any> {
    const sub = await this.subscriptionPlanService.getActiveSubscription(
      vendorId,
    );
    const canReceiveDirectEnquiries =
      sub?.benefits?.receiveDirectEnquiries === true;

    const [total, pending, viewed, contacted, converted] = await Promise.all([
      this.enquiryRepository.count({ where: { vendorId } }),
      this.enquiryRepository.count({
        where: { vendorId, status: VendorEnquiryStatus.PENDING },
      }),
      this.enquiryRepository.count({
        where: { vendorId, status: VendorEnquiryStatus.VIEWED },
      }),
      this.enquiryRepository.count({
        where: { vendorId, status: VendorEnquiryStatus.CONTACTED },
      }),
      this.enquiryRepository.count({
        where: { vendorId, status: VendorEnquiryStatus.CONVERTED },
      }),
    ]);

    return {
      canReceiveDirectEnquiries,
      planName: sub?.planName || 'Basic Plan',
      stats: {
        totalLeads: total,
        pending: pending,
        viewed: viewed,
        contacted: contacted,
        converted: converted,
      },
      message: canReceiveDirectEnquiries
        ? 'Enquiry statistics retrieved successfully'
        : 'Upgrade to Prime Plan (₹499/month) to unlock and contact these customer leads.',
    };
  }

  // =========================================================================
  // 7. ADMIN ENQUIRY MANAGEMENT
  // =========================================================================

  /**
   * Admin: View all customer enquiries across all vendors
   */
  async getAdminAllEnquiries(query: AdminQueryVendorEnquiryDto): Promise<any> {
    const page = query.page && query.page > 0 ? Number(query.page) : 1;
    const limit = query.limit && query.limit > 0 ? Number(query.limit) : 20;
    const skip = (page - 1) * limit;

    const qb = this.enquiryRepository.createQueryBuilder('enq');

    if (query.vendorId) {
      qb.andWhere('enq.vendorId = :vendorId', { vendorId: query.vendorId });
    }

    if (query.status) {
      qb.andWhere('enq.status = :status', { status: query.status });
    }

    if (query.search && query.search.trim()) {
      const searchTerm = `%${query.search.trim()}%`;
      qb.andWhere(
        '(enq.fullName LIKE :searchTerm OR enq.mobileNumber LIKE :searchTerm OR enq.message LIKE :searchTerm OR enq.enquiryId LIKE :searchTerm OR enq.vendorId LIKE :searchTerm OR enq.userId LIKE :searchTerm)',
        { searchTerm },
      );
    }

    qb.orderBy('enq.createdAt', 'DESC').skip(skip).take(limit);

    const [items, total] = await qb.getManyAndCount();

    return {
      message: 'All vendor enquiries retrieved successfully (Admin)',
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      data: items,
    };
  }

  /**
   * Admin: Delete an enquiry
   */
  async deleteAdminEnquiry(id: number): Promise<any> {
    const enquiry = await this.enquiryRepository.findOne({ where: { id } });
    if (!enquiry) {
      throw new NotFoundException('Enquiry not found');
    }

    await this.enquiryRepository.remove(enquiry);
    return {
      message: 'Vendor enquiry deleted successfully',
    };
  }
}
