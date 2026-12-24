import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, MoreThan, Repository } from 'typeorm';
import { VendorSubscriptionPlan } from './entities/vendor-subscription-plan.entity';
import {
  VendorPaymentStatus,
  VendorSubscription,
  VendorSubscriptionStatus,
} from './entities/vendor-subscription.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { CreateVendorSubscriptionPlanDto } from './dto/create-vendor-subscription-plan.dto';
import { UpdateVendorSubscriptionPlanDto } from './dto/update-vendor-subscription-plan.dto';
import { PurchaseVendorSubscriptionDto } from './dto/purchase-vendor-subscription.dto';
import { VerifyVendorPaymentDto } from './dto/verify-vendor-payment.dto';
import { CashfreeService } from './services/cashfree.service';

@Injectable()
export class VendorSubscriptionPlanService implements OnModuleInit {
  private readonly logger = new Logger(VendorSubscriptionPlanService.name);

  constructor(
    @InjectRepository(VendorSubscriptionPlan)
    private readonly planRepository: Repository<VendorSubscriptionPlan>,
    @InjectRepository(VendorSubscription)
    private readonly subscriptionRepository: Repository<VendorSubscription>,
    @InjectRepository(Vendor)
    private readonly vendorRepository: Repository<Vendor>,
    private readonly dataSource: DataSource,
    private readonly cashfreeService: CashfreeService,
  ) {}

  async onModuleInit() {
    await this.ensureTablesAndColumns();
    await this.seedDefaultPlans();
  }

  /**
   * Auto-heals MySQL schema by creating vendor_subscriptions table and ensuring all columns exist.
   */
  async ensureTablesAndColumns(): Promise<void> {
    try {
      await this.dataSource.query(`
        CREATE TABLE IF NOT EXISTS vendor_subscriptions (
          id INT AUTO_INCREMENT PRIMARY KEY,
          vendorId VARCHAR(30) NOT NULL,
          planId INT NOT NULL,
          planName VARCHAR(100) NOT NULL,
          amountPaid DECIMAL(10,2) NOT NULL DEFAULT 0.00,
          originalPrice DECIMAL(10,2) NULL,
          orderId VARCHAR(100) NOT NULL UNIQUE,
          paymentSessionId VARCHAR(255) NULL,
          transactionId VARCHAR(100) NULL,
          paymentStatus VARCHAR(50) NOT NULL DEFAULT 'PENDING',
          paymentMethod VARCHAR(50) NULL,
          status VARCHAR(50) NOT NULL DEFAULT 'PENDING_PAYMENT',
          startDate DATETIME NULL,
          expiryDate DATETIME NULL,
          durationDays INT NOT NULL DEFAULT 30,
          verifiedTag TINYINT(1) NOT NULL DEFAULT 0,
          elevatedVisibility TINYINT(1) NOT NULL DEFAULT 0,
          receiveDirectEnquiries TINYINT(1) NOT NULL DEFAULT 0,
          offersAndAds TINYINT(1) NOT NULL DEFAULT 0,
          planFeatures JSON NULL,
          rawPaymentResponse JSON NULL,
          createdAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
          updatedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
          INDEX idx_vendor_sub_status (vendorId, status)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      // Ensure originalPrice exists on vendor_subscription_plans table
      try {
        await this.dataSource.query(`
          ALTER TABLE vendor_subscription_plans
          ADD COLUMN originalPrice DECIMAL(10,2) NULL DEFAULT NULL AFTER price;
        `);
      } catch (_) {}

      // Ensure originalPrice exists on vendor_subscriptions table
      try {
        await this.dataSource.query(`
          ALTER TABLE vendor_subscriptions
          ADD COLUMN originalPrice DECIMAL(10,2) NULL DEFAULT NULL AFTER amountPaid;
        `);
      } catch (_) {}

      this.logger.log('vendor_subscriptions table and columns verified/created successfully.');
    } catch (err: any) {
      this.logger.warn(
        `Auto-healing vendor_subscriptions table notice: ${err.message}`,
      );
    }
  }

  /**
   * Seed / Synchronize standard 2-tier Vendor Plans:
   * 1. Basic Plan (Free, ₹0)
   * 2. Prime Plan (Paid, ₹499/month, Original Price ₹1599)
   */
  async seedDefaultPlans(): Promise<void> {
    const defaultPlans: Partial<VendorSubscriptionPlan>[] = [
      {
        name: 'Basic Plan',
        price: 0,
        originalPrice: 0,
        duration: 30,
        features: [
          'Standard Vendor Profile Listing',
          'Standard Search Placement',
          'Basic Profile Views',
        ],
      },
      {
        name: 'Prime Plan',
        price: 499,
        originalPrice: 1599,
        duration: 30,
        features: [
          'Verified Tag on website',
          'Elevated Profile Visibility for Enhanced Customer Responses',
          'Receive enquiries directly from customers',
          'Offers and Ads promotion',
        ],
      },
    ];

    for (const p of defaultPlans) {
      const existing = await this.planRepository.findOne({
        where: { name: p.name },
      });

      if (!existing) {
        await this.planRepository.save(this.planRepository.create(p));
        this.logger.log(`Created vendor subscription plan: ${p.name}`);
      } else {
        existing.price = p.price!;
        if (p.originalPrice !== undefined) {
          existing.originalPrice = p.originalPrice;
        }
        existing.duration = p.duration!;
        existing.features = p.features!;
        await this.planRepository.save(existing);
      }
    }
    this.logger.log(
      'Default vendor subscription plans seeded/synchronized successfully.',
    );
  }


  // =========================================================================
  // 1. ACTIVE SUBSCRIPTION & FREE BASIC PLAN FALLBACK
  // =========================================================================

  /**
   * Returns the current active subscription for a vendor.
   * CORE BUSINESS RULE: If the vendor has no active paid subscription (or expired),
   * they automatically default to the "0" / Free Basic Plan with free-tier privileges.
   */
  async getActiveSubscription(vendorId: string): Promise<any> {
    if (!vendorId) {
      throw new BadRequestException('vendorId is required');
    }

    const vendor = await this.vendorRepository.findOne({
      where: { vendorId },
    });
    if (!vendor) {
      throw new NotFoundException(`Vendor with ID ${vendorId} not found`);
    }

    const now = new Date();

    // Look for currently active paid subscription
    const activeSub = await this.subscriptionRepository.findOne({
      where: {
        vendorId,
        status: VendorSubscriptionStatus.ACTIVE,
        paymentStatus: VendorPaymentStatus.PAID,
        expiryDate: MoreThan(now),
      },
      order: { expiryDate: 'DESC' },
    });

    if (activeSub) {
      const daysRemaining = Math.max(
        0,
        Math.ceil(
          (activeSub.expiryDate.getTime() - now.getTime()) /
            (1000 * 60 * 60 * 24),
        ),
      );

      return {
        isSubscribed: true,
        isFreePlan: false,
        tier: 'PRIME',
        planName: activeSub.planName,
        amountPaid: activeSub.amountPaid,
        originalPrice: activeSub.originalPrice ?? null,
        status: activeSub.status,
        paymentStatus: activeSub.paymentStatus,
        startDate: activeSub.startDate,
        expiryDate: activeSub.expiryDate,
        daysRemaining,
        orderId: activeSub.orderId,
        transactionId: activeSub.transactionId,
        benefits: {
          verifiedTag: activeSub.verifiedTag,
          elevatedVisibility: activeSub.elevatedVisibility,
          receiveDirectEnquiries: activeSub.receiveDirectEnquiries,
          offersAndAds: activeSub.offersAndAds,
          planFeatures: activeSub.planFeatures || [
            'Verified Tag on website',
            'Elevated Profile Visibility for Enhanced Customer Responses',
            'Receive enquiries directly from customers',
            'Offers and Ads promotion',
          ],
        },
        subscription: activeSub,
      };
    }

    // -----------------------------------------------------------------------
    // FALLBACK: Vendor is on the "0"/Free Basic Plan
    // -----------------------------------------------------------------------
    return {
      isSubscribed: false,
      isFreePlan: true,
      tier: 'FREE_BASIC',
      planName: 'Basic Plan',
      amountPaid: 0,
      originalPrice: 0,
      status: 'ACTIVE',
      paymentStatus: 'PAID',
      startDate: null,
      expiryDate: null,
      daysRemaining: null,
      orderId: null,
      transactionId: null,
      benefits: {
        verifiedTag: false,
        elevatedVisibility: false,
        receiveDirectEnquiries: false,
        offersAndAds: false,
        planFeatures: [
          'Standard Vendor Profile Listing',
          'Standard Search Placement',
          'Basic Profile Views',
        ],
      },
      message:
        'Vendor is currently on the free Basic Plan (₹0). Subscribe to the Prime Plan (₹499/month) to unlock Verified Tag, Direct Enquiries, Elevated Visibility, and Offers & Ads promotion.',
    };

  }

  // =========================================================================
  // 2. PURCHASE SUBSCRIPTION (CASHFREE PG / INSTANT FREE)
  // =========================================================================

  /**
   * Initiate subscription purchase:
   * - Free Basic Plan (₹0) -> Activates instantly without payment gateway.
   * - Prime Plan (₹499) -> Creates Cashfree Order and returns payment_session_id.
   */
  async purchase(
    vendorId: string,
    dto: PurchaseVendorSubscriptionDto,
  ): Promise<any> {
    const vendor = await this.vendorRepository.findOne({
      where: { vendorId },
    });
    if (!vendor) {
      throw new NotFoundException(`Vendor with ID ${vendorId} not found`);
    }

    const plan = await this.planRepository.findOne({
      where: { id: dto.planId },
    });
    if (!plan) {
      throw new NotFoundException(`Subscription Plan ID ${dto.planId} not found`);
    }

    // --- CASE A: Free Basic Plan (₹0) ---
    if (plan.price <= 0) {
      const freeOrderId = `FREE_VEN_${Date.now()}_${vendorId}`;
      const durationDays = plan.duration || 30;
      const startDate = new Date();
      const expiryDate = new Date(
        Date.now() + durationDays * 24 * 60 * 60 * 1000,
      );

      const freeSubscription = this.subscriptionRepository.create({
        vendorId,
        planId: plan.id,
        planName: plan.name,
        amountPaid: 0,
        originalPrice: plan.originalPrice ?? 0,
        orderId: freeOrderId,
        paymentSessionId: null,
        transactionId: 'FREE_ACTIVATION',
        paymentStatus: VendorPaymentStatus.PAID,
        paymentMethod: 'FREE',
        status: VendorSubscriptionStatus.ACTIVE,
        startDate,
        expiryDate,
        durationDays,
        verifiedTag: false,
        elevatedVisibility: false,
        receiveDirectEnquiries: false,
        offersAndAds: false,
        planFeatures: plan.features || [
          'Standard Vendor Profile Listing',
          'Standard Search Placement',
          'Basic Profile Views',
        ],
        rawPaymentResponse: { note: 'Free Basic Plan Activated' },
      });

      const saved = await this.subscriptionRepository.save(freeSubscription);

      return {
        message: 'Basic Free Plan (₹0) activated successfully.',
        isFreePlan: true,
        orderId: freeOrderId,
        subscription: saved,
      };
    }

    // --- CASE B: Prime Plan (Paid via Cashfree PG) ---
    const orderId = `VB_VEN_SUB_${Date.now()}_${vendorId}`;
    const returnUrl =
      dto.returnUrl ||
      `https://vivahbandhan.com/vendor/payment-status?order_id=${orderId}`;

    const cashfreeOrder = await this.cashfreeService.createOrder({
      order_id: orderId,
      order_amount: plan.price,
      customer_details: {
        customer_id: vendor.vendorId,
        customer_name: vendor.name || vendor.businessName || 'Vendor',
        customer_email: vendor.email || 'vendor@vivahbandhan.com',
        customer_phone: vendor.phone,
      },
      order_note: `Vivah Bandhan Vendor Subscription - ${plan.name}`,
      return_url: returnUrl,
    });

    const isPrime =
      plan.name.toLowerCase().includes('prime') ||
      plan.features?.some((f) => f.toLowerCase().includes('verified'));

    const newSubscription = this.subscriptionRepository.create({
      vendorId,
      planId: plan.id,
      planName: plan.name,
      amountPaid: plan.price,
      originalPrice: plan.originalPrice ?? null,
      orderId: orderId,
      paymentSessionId: cashfreeOrder.payment_session_id,
      paymentStatus: VendorPaymentStatus.PENDING,
      status: VendorSubscriptionStatus.PENDING_PAYMENT,
      durationDays: plan.duration || 30,
      verifiedTag: isPrime,
      elevatedVisibility: isPrime,
      receiveDirectEnquiries: isPrime,
      offersAndAds: isPrime,
      planFeatures: plan.features,
      rawPaymentResponse: cashfreeOrder,
    });

    await this.subscriptionRepository.save(newSubscription);

    return {
      message:
        'Payment order generated successfully. Complete payment using Cashfree payment_session_id.',
      isFreePlan: false,
      orderId: orderId,
      paymentSessionId: cashfreeOrder.payment_session_id,
      orderAmount: plan.price,
      originalPrice: plan.originalPrice ?? null,
      discountAmount:
        plan.originalPrice && plan.originalPrice > plan.price
          ? Number((plan.originalPrice - plan.price).toFixed(2))
          : 0,
      currency: 'INR',
      planName: plan.name,
      durationDays: plan.duration || 30,
      customerDetails: {
        vendorId: vendor.vendorId,
        name: vendor.name || vendor.businessName,
        phone: vendor.phone,
      },
    };

  }

  // =========================================================================
  // 3. VERIFY CASHFREE PAYMENT & ACTIVATE PRIME SUBSCRIPTION
  // =========================================================================

  /**
   * Verify Cashfree Payment status and activate prime subscription entitlements.
   */
  async verifyPayment(
    vendorId: string,
    dto: VerifyVendorPaymentDto,
  ): Promise<any> {
    const subscription = await this.subscriptionRepository.findOne({
      where: { orderId: dto.orderId },
    });

    if (!subscription) {
      throw new NotFoundException(`Order with ID ${dto.orderId} not found`);
    }

    if (vendorId && subscription.vendorId !== vendorId) {
      throw new ForbiddenException('Order does not belong to this vendor');
    }

    // If already verified and active
    if (
      subscription.paymentStatus === VendorPaymentStatus.PAID &&
      subscription.status === VendorSubscriptionStatus.ACTIVE
    ) {
      return {
        message: 'Vendor Prime Subscription is already active',
        status: 'SUCCESS',
        subscription,
      };
    }

    // Query Cashfree API
    const cfOrder = await this.cashfreeService.getOrder(dto.orderId);
    const payments = await this.cashfreeService.getOrderPayments(dto.orderId);

    if (cfOrder.order_status === 'PAID') {
      const now = new Date();
      const durationDays = subscription.durationDays || 30;

      const existingActive = await this.subscriptionRepository.findOne({
        where: {
          vendorId: subscription.vendorId,
          status: VendorSubscriptionStatus.ACTIVE,
          paymentStatus: VendorPaymentStatus.PAID,
          expiryDate: MoreThan(now),
        },
        order: { expiryDate: 'DESC' },
      });

      const baseExpiryDate =
        existingActive && existingActive.expiryDate > now
          ? new Date(existingActive.expiryDate)
          : now;
      const expiryDate = new Date(
        baseExpiryDate.getTime() + durationDays * 24 * 60 * 60 * 1000,
      );

      const successfulPayment = payments?.find(
        (p) => p.payment_status === 'SUCCESS',
      );

      // Deactivate any previous active subscriptions for this vendor
      await this.subscriptionRepository
        .createQueryBuilder()
        .update(VendorSubscription)
        .set({ status: VendorSubscriptionStatus.EXPIRED })
        .where('vendorId = :vendorId AND status = :status AND id != :id', {
          vendorId: subscription.vendorId,
          status: VendorSubscriptionStatus.ACTIVE,
          id: subscription.id,
        })
        .execute();

      // Activate current subscription
      subscription.paymentStatus = VendorPaymentStatus.PAID;
      subscription.status = VendorSubscriptionStatus.ACTIVE;
      subscription.startDate = now;
      subscription.expiryDate = expiryDate;
      subscription.transactionId =
        successfulPayment?.cf_payment_id?.toString() ||
        cfOrder.cf_order_id?.toString() ||
        dto.orderId;
      subscription.paymentMethod =
        successfulPayment?.payment_group ||
        successfulPayment?.payment_method ||
        'ONLINE';
      subscription.rawPaymentResponse = {
        order: cfOrder,
        payments: payments,
      };

      const saved = await this.subscriptionRepository.save(subscription);

      // Automatically unlock past waiting enquiries upon subscribing to Prime
      try {
        await this.dataSource.query(
          `UPDATE vendor_enquiries SET isDirectDelivered = 1 WHERE vendorId = ?`,
          [subscription.vendorId],
        );
      } catch (_) {}

      this.logger.log(
        `Prime Vendor Subscription activated for vendor: ${subscription.vendorId} (Order: ${dto.orderId})`,
      );

      return {
        message:
          'Payment verified successfully. Prime Vendor Subscription is now ACTIVE!',
        status: 'SUCCESS',
        subscription: saved,
      };
    }

    // Payment not yet paid
    subscription.paymentStatus = cfOrder.order_status;
    subscription.rawPaymentResponse = {
      order: cfOrder,
      payments: payments,
    };
    await this.subscriptionRepository.save(subscription);

    return {
      message: `Payment status is ${cfOrder.order_status}. Subscription not activated.`,
      status: cfOrder.order_status,
      orderId: dto.orderId,
    };
  }

  // =========================================================================
  // 4. CASHFREE WEBHOOK HANDLER
  // =========================================================================

  /**
   * Handle Cashfree async webhooks for vendor subscriptions
   */
  async handleWebhook(payload: any): Promise<any> {
    this.logger.log(
      `Received Cashfree Vendor Webhook: ${JSON.stringify(payload)}`,
    );

    const orderId =
      payload?.data?.order?.order_id ||
      payload?.order_id ||
      payload?.data?.order_id;

    if (!orderId) {
      return { status: 'IGNORED', message: 'No order_id in webhook payload' };
    }

    const subscription = await this.subscriptionRepository.findOne({
      where: { orderId },
    });

    if (!subscription) {
      return { status: 'IGNORED', message: 'Order not found' };
    }

    if (
      subscription.paymentStatus === VendorPaymentStatus.PAID &&
      subscription.status === VendorSubscriptionStatus.ACTIVE
    ) {
      return { status: 'ALREADY_PROCESSED' };
    }

    return await this.verifyPayment(subscription.vendorId, { orderId });
  }

  // =========================================================================
  // 5. VENDOR SUBSCRIPTION HISTORY
  // =========================================================================

  /**
   * Retrieve vendor's past subscription and payment history
   */
  async getSubscriptionHistory(vendorId: string): Promise<any[]> {
    return await this.subscriptionRepository.find({
      where: { vendorId },
      order: { createdAt: 'DESC' },
    });
  }

  // =========================================================================
  // 6. ADMIN PLAN CRUD
  // =========================================================================

  /**
   * Create a new vendor subscription plan (Admin Only)
   */
  async create(
    dto: CreateVendorSubscriptionPlanDto,
  ): Promise<VendorSubscriptionPlan> {
    const exists = await this.planRepository.findOne({
      where: { name: dto.name.trim() },
    });

    if (exists) {
      throw new ConflictException('Subscription plan already exists');
    }

    const plan = this.planRepository.create({
      ...dto,
      name: dto.name.trim(),
    });

    return await this.planRepository.save(plan);
  }

  /**
   * Retrieve all vendor subscription plans ordered newest first
   */
  async findAll(): Promise<VendorSubscriptionPlan[]> {
    return await this.planRepository.find({
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Retrieve a single vendor subscription plan by ID
   */
  async findById(id: number): Promise<VendorSubscriptionPlan> {
    const plan = await this.planRepository.findOne({
      where: { id },
    });

    if (!plan) {
      throw new NotFoundException('Subscription plan not found');
    }

    return plan;
  }

  /**
   * Update an existing vendor subscription plan by ID (Admin Only)
   */
  async update(
    id: number,
    dto: UpdateVendorSubscriptionPlanDto,
  ): Promise<VendorSubscriptionPlan> {
    const plan = await this.findById(id);

    if (dto.name && dto.name.trim() !== plan.name) {
      const duplicate = await this.planRepository.findOne({
        where: { name: dto.name.trim() },
      });

      if (duplicate && duplicate.id !== id) {
        throw new ConflictException(
          'Subscription plan with this name already exists',
        );
      }
      plan.name = dto.name.trim();
    }

    if (dto.price !== undefined) {
      plan.price = dto.price;
    }

    if (dto.originalPrice !== undefined) {
      plan.originalPrice = dto.originalPrice;
    }

    if (dto.duration !== undefined) {
      plan.duration = dto.duration;
    }

    if (dto.features !== undefined) {
      plan.features = dto.features;
    }

    return await this.planRepository.save(plan);

  }

  /**
   * Delete a vendor subscription plan by ID (Admin Only)
   */
  async remove(id: number): Promise<boolean> {
    const plan = await this.findById(id);
    await this.planRepository.remove(plan);
    return true;
  }

  /**
   * Admin: View all vendor subscriptions across all vendors with pagination & filtering
   */
  async getAdminAllSubscriptions(
    page: number = 1,
    limit: number = 20,
    status?: string,
  ): Promise<any> {
    const skip = (page - 1) * limit;
    const query = this.subscriptionRepository.createQueryBuilder('sub');

    if (status) {
      query.andWhere('sub.status = :status', { status });
    }

    query.orderBy('sub.createdAt', 'DESC').skip(skip).take(limit);

    const [items, total] = await query.getManyAndCount();

    return {
      data: items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }
}

