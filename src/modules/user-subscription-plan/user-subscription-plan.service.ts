import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan, MoreThan, DataSource } from 'typeorm';
import { UserSubscriptionPlan } from './entities/user-subscription-plan.entity';
import {
  UserSubscription,
  UserSubscriptionStatus,
  PaymentStatus,
} from './entities/user-subscription.entity';
import { UserContactView } from './entities/user-contact-view.entity';
import { User } from '../user/entities/user.entity';
import { CreateUserSubscriptionPlanDto } from './dto/create-user-subscription-plan.dto';
import { UpdateUserSubscriptionPlanDto } from './dto/update-user-subscription-plan.dto';
import { PurchaseUserSubscriptionDto } from './dto/purchase-user-subscription.dto';
import { VerifyPaymentDto } from './dto/verify-payment.dto';
import { CashfreeService } from './services/cashfree.service';
import {
  BASE_PLAN_FEATURE_CONFIG,
  PREMIUM_PLAN_FEATURE_CONFIG,
  LUXOR_PLAN_FEATURE_CONFIG,
  PlanFeatureConfig,
} from './interfaces/plan-feature-config.interface';

@Injectable()
export class UserSubscriptionPlanService implements OnModuleInit {
  private readonly logger = new Logger(UserSubscriptionPlanService.name);

  constructor(
    @InjectRepository(UserSubscriptionPlan)
    private readonly planRepository: Repository<UserSubscriptionPlan>,
    @InjectRepository(UserSubscription)
    private readonly subscriptionRepository: Repository<UserSubscription>,
    @InjectRepository(UserContactView)
    private readonly contactViewRepository: Repository<UserContactView>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly cashfreeService: CashfreeService,
    private readonly dataSource: DataSource,
  ) { }

  // =========================================================================
  // 1. ADMIN SUBSCRIPTION PLANS MANAGEMENT & AUTO SCHEMA MIGRATION
  // =========================================================================

  async onModuleInit() {
    await this.ensureTablesAndColumns();
    await this.seedDefaultPlans();
  }

  /**
   * Helper: Ensure tables and all entity columns exist in MySQL database
   */
  private async ensureTablesAndColumns(): Promise<void> {
    try {
      // 1. Ensure user_subscription_plans table exists
      await this.dataSource.query(`
        CREATE TABLE IF NOT EXISTS \`user_subscription_plans\` (
          \`id\` INT NOT NULL AUTO_INCREMENT,
          \`name\` VARCHAR(100) NOT NULL,
          \`price\` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
          \`originalPrice\` DECIMAL(10,2) NULL,
          \`duration\` INT NOT NULL DEFAULT 30,
          \`features\` TEXT NULL,
          \`featureConfig\` TEXT NULL,
          \`createdAt\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
          \`updatedAt\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`UQ_user_subscription_plans_name\` (\`name\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      // Check for missing columns in user_subscription_plans
      const planCols = await this.dataSource.query('SHOW COLUMNS FROM `user_subscription_plans`');
      const planColNames = (planCols || []).map((c: any) => c.Field);

      if (!planColNames.includes('originalPrice')) {
        this.logger.log('Adding missing column `originalPrice` to `user_subscription_plans`...');
        await this.dataSource.query('ALTER TABLE `user_subscription_plans` ADD COLUMN `originalPrice` DECIMAL(10,2) NULL AFTER `price`');
      }
      if (!planColNames.includes('featureConfig')) {
        this.logger.log('Adding missing column `featureConfig` to `user_subscription_plans`...');
        await this.dataSource.query('ALTER TABLE `user_subscription_plans` ADD COLUMN `featureConfig` TEXT NULL AFTER `features`');
      }

      // 2. Ensure user_subscriptions table exists
      await this.dataSource.query(`
        CREATE TABLE IF NOT EXISTS \`user_subscriptions\` (
          \`id\` INT NOT NULL AUTO_INCREMENT,
          \`userId\` VARCHAR(30) NOT NULL,
          \`planId\` INT NOT NULL,
          \`planName\` VARCHAR(100) NOT NULL,
          \`amountPaid\` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
          \`orderId\` VARCHAR(100) NOT NULL,
          \`paymentSessionId\` VARCHAR(255) NULL,
          \`transactionId\` VARCHAR(100) NULL,
          \`paymentStatus\` VARCHAR(50) NOT NULL DEFAULT 'PENDING',
          \`paymentMethod\` VARCHAR(50) NULL,
          \`status\` VARCHAR(50) NOT NULL DEFAULT 'PENDING_PAYMENT',
          \`startDate\` DATETIME NULL,
          \`expiryDate\` DATETIME NULL,
          \`durationDays\` INT NOT NULL DEFAULT 30,
          \`contactViewsTotal\` INT NOT NULL DEFAULT 0,
          \`contactViewsUsed\` INT NOT NULL DEFAULT 0,
          \`contactViewsRemaining\` INT NOT NULL DEFAULT 0,
          \`chatEnabled\` TINYINT(1) NOT NULL DEFAULT 0,
          \`chatMessagesTotal\` INT NOT NULL DEFAULT -1,
          \`chatMessagesUsed\` INT NOT NULL DEFAULT 0,
          \`chatMessagesRemaining\` INT NOT NULL DEFAULT -1,
          \`horoscopeViewsTotal\` INT NOT NULL DEFAULT 0,
          \`horoscopeViewsUsed\` INT NOT NULL DEFAULT 0,
          \`horoscopeViewsRemaining\` INT NOT NULL DEFAULT 0,
          \`dailyInterestLimit\` INT NOT NULL DEFAULT 10,
          \`viewProfileVisitors\` TINYINT(1) NOT NULL DEFAULT 0,
          \`profileBoost\` TINYINT(1) NOT NULL DEFAULT 0,
          \`prioritySupport\` TINYINT(1) NOT NULL DEFAULT 0,
          \`planFeatures\` TEXT NULL,
          \`featureConfig\` TEXT NULL,
          \`rawPaymentResponse\` TEXT NULL,
          \`createdAt\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
          \`updatedAt\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`UQ_user_subscriptions_orderId\` (\`orderId\`),
          INDEX \`IDX_user_subscriptions_user_status\` (\`userId\`, \`status\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      // Check for missing columns in user_subscriptions
      const subCols = await this.dataSource.query('SHOW COLUMNS FROM `user_subscriptions`');
      const subColNames = (subCols || []).map((c: any) => c.Field);

      const subColumnsToCheck: { name: string; type: string }[] = [
        { name: 'contactViewsTotal', type: 'INT NOT NULL DEFAULT 0' },
        { name: 'contactViewsUsed', type: 'INT NOT NULL DEFAULT 0' },
        { name: 'contactViewsRemaining', type: 'INT NOT NULL DEFAULT 0' },
        { name: 'chatEnabled', type: 'TINYINT(1) NOT NULL DEFAULT 0' },
        { name: 'chatMessagesTotal', type: 'INT NOT NULL DEFAULT -1' },
        { name: 'chatMessagesUsed', type: 'INT NOT NULL DEFAULT 0' },
        { name: 'chatMessagesRemaining', type: 'INT NOT NULL DEFAULT -1' },
        { name: 'horoscopeViewsTotal', type: 'INT NOT NULL DEFAULT 0' },
        { name: 'horoscopeViewsUsed', type: 'INT NOT NULL DEFAULT 0' },
        { name: 'horoscopeViewsRemaining', type: 'INT NOT NULL DEFAULT 0' },
        { name: 'dailyInterestLimit', type: 'INT NOT NULL DEFAULT 10' },
        { name: 'viewProfileVisitors', type: 'TINYINT(1) NOT NULL DEFAULT 0' },
        { name: 'profileBoost', type: 'TINYINT(1) NOT NULL DEFAULT 0' },
        { name: 'prioritySupport', type: 'TINYINT(1) NOT NULL DEFAULT 0' },
        { name: 'planFeatures', type: 'TEXT NULL' },
        { name: 'featureConfig', type: 'TEXT NULL' },
        { name: 'rawPaymentResponse', type: 'TEXT NULL' },
      ];

      for (const col of subColumnsToCheck) {
        if (!subColNames.includes(col.name)) {
          this.logger.log(`Adding missing column \`${col.name}\` to \`user_subscriptions\`...`);
          await this.dataSource.query(`ALTER TABLE \`user_subscriptions\` ADD COLUMN \`${col.name}\` ${col.type}`);
        }
      }

      // 3. Ensure user_contact_views table exists
      await this.dataSource.query(`
        CREATE TABLE IF NOT EXISTS \`user_contact_views\` (
          \`id\` INT NOT NULL AUTO_INCREMENT,
          \`viewerUserId\` VARCHAR(30) NOT NULL,
          \`viewedUserId\` VARCHAR(30) NOT NULL,
          \`subscriptionId\` INT NULL,
          \`createdAt\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`UQ_user_contact_views_viewer_viewed\` (\`viewerUserId\`, \`viewedUserId\`),
          INDEX \`IDX_user_contact_views_viewer\` (\`viewerUserId\`),
          INDEX \`IDX_user_contact_views_viewed\` (\`viewedUserId\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      this.logger.log('Database tables & columns for user subscription verified successfully.');
    } catch (err: any) {
      this.logger.error(`Error verifying/migrating user subscription tables: ${err.message}`, err.stack);
    }
  }

  /**
   * Helper: Get static default feature configuration by plan name
   */
  getDefaultFeatureConfig(planName: string): PlanFeatureConfig {
    const name = String(planName || '').trim().toLowerCase();
    if (name.includes('luxor')) {
      return { ...LUXOR_PLAN_FEATURE_CONFIG };
    }
    if (name.includes('premium')) {
      return { ...PREMIUM_PLAN_FEATURE_CONFIG };
    }
    return { ...BASE_PLAN_FEATURE_CONFIG };
  }

  /**
   * Helper: Parse features and static featureConfig into structured flags & limits
   */
  private parseFeatureLimits(planOrDto: {
    features?: string[];
    price?: number;
    name?: string;
    featureConfig?: Record<string, any>;
  }) {
    const config = (planOrDto.featureConfig ||
      this.getDefaultFeatureConfig(planOrDto.name || '')) as PlanFeatureConfig;

    let contactLimit = config.contactViewLimit !== undefined ? config.contactViewLimit : 0;
    let chat = Boolean(config.chatsAccess);
    let horoscope = config.otherProfileDetailsShow ? -1 : 0;
    let interestLimit = config.dailyInterestLimit !== undefined ? config.dailyInterestLimit : 5;
    let visitors = Boolean(config.whoViewedProfileCount > 0);
    let boost = Boolean(config.spotlight && config.spotlight !== 'x');
    let support = Boolean(config.assistedMarriage && config.assistedMarriage !== 'x');

    if (Array.isArray(planOrDto.features) && (!planOrDto.featureConfig || Object.keys(planOrDto.featureConfig).length === 0)) {
      const lowerArr = planOrDto.features.map((f) => String(f).toLowerCase());
      const combined = lowerArr.join(' ');

      if (combined.includes('open') || combined.includes('chat') || combined.includes('messaging')) {
        if (!combined.includes('no chat') && !combined.includes('without chat') && !combined.includes('chats access: -')) {
          chat = true;
        }
      }

      const contactMatch = combined.match(/(\d+)\s*(?:verified\s*)?(?:contact|phone)/);
      if (contactMatch) {
        contactLimit = parseInt(contactMatch[1], 10);
      }

      const interestMatch = combined.match(/(\d+)\s*interest/);
      if (interestMatch) {
        interestLimit = parseInt(interestMatch[1], 10);
      }
    }

    return {
      contactViewsLimit: contactLimit,
      chatEnabled: chat,
      chatMessagesLimit: chat ? -1 : 0,
      horoscopeViewsLimit: horoscope,
      dailyInterestLimit: interestLimit,
      viewProfileVisitors: visitors,
      profileBoost: boost,
      prioritySupport: support,
      featureConfig: config,
    };
  }

  /**
   * Create a new user subscription plan (Admin)
   */
  async create(dto: CreateUserSubscriptionPlanDto): Promise<UserSubscriptionPlan> {
    const existing = await this.planRepository.findOne({
      where: { name: dto.name.trim() },
    });

    if (existing) {
      throw new ConflictException('Subscription plan with this name already exists');
    }

    const defaultCfg = this.getDefaultFeatureConfig(dto.name);
    const featureConfig = { ...defaultCfg, ...(dto.featureConfig || {}) };

    const plan = this.planRepository.create({
      name: dto.name.trim(),
      price: dto.price,
      originalPrice: dto.originalPrice ?? null,
      duration: dto.duration,
      features: dto.features || [],
      featureConfig,
    });

    return await this.planRepository.save(plan);
  }

  /**
   * Retrieve all user subscription plans
   */
  async findAll(onlyActive: boolean = false): Promise<UserSubscriptionPlan[]> {
    const plans = await this.planRepository.find({
      order: { price: 'ASC' },
    });

    // Ensure featureConfig is populated on all returned plans
    return plans.map((plan) => {
      if (!plan.featureConfig || Object.keys(plan.featureConfig).length === 0) {
        plan.featureConfig = this.getDefaultFeatureConfig(plan.name);
      }
      return plan;
    });
  }

  /**
   * Retrieve a single user subscription plan by ID
   */
  async findById(id: number): Promise<UserSubscriptionPlan> {
    const plan = await this.planRepository.findOne({
      where: { id },
    });

    if (!plan) {
      throw new NotFoundException(`Subscription plan with ID ${id} not found`);
    }

    if (!plan.featureConfig || Object.keys(plan.featureConfig).length === 0) {
      plan.featureConfig = this.getDefaultFeatureConfig(plan.name);
    }

    return plan;
  }

  /**
   * Update an existing user subscription plan by ID
   */
  async update(
    id: number,
    dto: UpdateUserSubscriptionPlanDto,
  ): Promise<UserSubscriptionPlan> {
    const plan = await this.findById(id);

    if (dto.name && dto.name.trim() !== plan.name) {
      const duplicate = await this.planRepository.findOne({
        where: { name: dto.name.trim() },
      });
      if (duplicate && duplicate.id !== id) {
        throw new ConflictException('Subscription plan with this name already exists');
      }
      plan.name = dto.name.trim();
    }

    if (dto.price !== undefined) plan.price = dto.price;
    if (dto.originalPrice !== undefined) plan.originalPrice = dto.originalPrice;
    if (dto.duration !== undefined) plan.duration = dto.duration;
    if (dto.features !== undefined) plan.features = dto.features;

    if (dto.featureConfig !== undefined) {
      const { profilePicsAllowed: _ignored, ...editableConfig } =
        dto.featureConfig;
      plan.featureConfig = {
        ...(plan.featureConfig || this.getDefaultFeatureConfig(plan.name)),
        ...editableConfig,
        profilePicsAllowed: 1,
      };
    }

    return await this.planRepository.save(plan);
  }

  /**
   * Delete a user subscription plan by ID
   */
  async remove(id: number): Promise<boolean> {
    const plan = await this.findById(id);
    await this.planRepository.delete({ id: plan.id });
    return true;
  }

  /**
   * Seed / Sync standard default plans matching the specification table (Base Plan, Premium Plan, Luxor Plan)
   */
  async seedDefaultPlans(): Promise<void> {
    const defaultPlans: Partial<UserSubscriptionPlan>[] = [
      {
        name: 'Base Plan',
        price: 0,
        originalPrice: 299,
        duration: 30,
        features: [
          'Short Name Display (DOB Hidden)',
          'Send up to 150 Interests / Month (5 daily)',
          '1 Profile Photo Allowed',
          'Matchmaking Compatibility Score',
          'View up to 25 Profile Visitors',
          'No Direct Contact Number Views',
          'Chats Access: Disabled',
        ],
        featureConfig: { ...BASE_PLAN_FEATURE_CONFIG },
      },
      {
        name: 'Premium Plan',
        price: 499,
        originalPrice: 1599,
        duration: 90,
        features: [
          'Full Name & Full DOB Display',
          'Selfie Verified Profile Badge',
          'Open Direct Real-time Chat Access',
          'Search Bar & Filters Visibility',
          'View 75 Verified Contact Numbers',
          'Send up to 500 Interests / 3 Months (25 daily)',
          'Enhanced Spotlight Search Boost',
          'Full Profile Photos (3 images)',
          'View 50 Profile Visitors',
          'Horoscope, Family Tree, Hobbies, Income Details',
          'Astrology Matchmaking & 1:1 Preference Mapping',
          'Print Bio Profile (Self & Mutual)',
          'Block & Report Profile Actions',
          'Assisted Marriage Support Available',
          'Up to 5 Latest Bio Templates',
        ],
        featureConfig: { ...PREMIUM_PLAN_FEATURE_CONFIG },
      },
      {
        name: 'Luxor Plan',
        price: 999,
        originalPrice: 2999,
        duration: 180,
        features: [
          'Full Name & Full DOB Display',
          'Selfie Verified Profile Badge',
          'Open Direct Real-time Chat Access',
          'Search Bar & Filters Visibility',
          'Advanced Filters (Nearby, Prime Only, NRI/Elite Profiles)',
          'View 350 Verified Contact Numbers',
          'Send up to 1200 Interests / 6 Months (50 daily)',
          'Gold Badge with Enhanced + New Profiles Spotlight',
          'Full Profile Photos (3 images)',
          'View 150 Profile Visitors',
          'Horoscope, Family Tree, Hobbies, Income Details',
          'Astrology Matchmaking & 1:1 Preference Mapping',
          'Print Bio Profile (Self & Mutual)',
          'Block & Report Profile Actions',
          'Assisted Marriage Support Available',
          'Up to 10 Latest Bio Templates',
        ],
        featureConfig: { ...LUXOR_PLAN_FEATURE_CONFIG },
      },
    ];

    for (const p of defaultPlans) {
      const existing = await this.planRepository.findOne({
        where: { name: p.name },
      });

      if (!existing) {
        await this.planRepository.save(this.planRepository.create(p));
        this.logger.log(`Created subscription plan: ${p.name}`);
      } else {
        // Ensure static featureConfig and originalPrice are updated if missing
        existing.price = p.price!;
        existing.originalPrice = p.originalPrice!;
        existing.duration = p.duration!;
        existing.features = p.features!;
        existing.featureConfig = {
          ...(p.featureConfig || {}),
          ...(existing.featureConfig || {}),
        };
        await this.planRepository.save(existing);
      }
    }
    this.logger.log('Default user subscription plans seeded/synchronized successfully');
  }

  // =========================================================================
  // 2. USER SUBSCRIPTION & CASHFREE PAYMENT INTEGRATION
  // =========================================================================

  /**
   * Initiate subscription purchase with Cashfree Payment Gateway
   */
  async purchase(
    userId: string,
    dto: PurchaseUserSubscriptionDto,
  ) {
    const user = await this.userRepository.findOne({ where: { userId } });
    if (!user) {
      throw new NotFoundException(`User with ID '${userId}' not found`);
    }

    const plan = await this.planRepository.findOne({
      where: { id: dto.planId },
    });

    if (!plan) {
      throw new NotFoundException(
        `Subscription plan with ID ${dto.planId} is not available`,
      );
    }

    const orderId = `VB_SUB_${Date.now()}_${userId}`;
    const amount = Number(plan.price);

    // Free plan instant activation
    if (amount <= 0) {
      return await this.activateFreePlan(user, plan, orderId);
    }

    // Call Cashfree API to create PG Order
    const cashfreeOrder = await this.cashfreeService.createOrder({
      order_id: orderId,
      order_amount: amount,
      order_currency: 'INR',
      customer_details: {
        customer_id: user.userId,
        customer_name: `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'User',
        customer_email: user.email || 'user@vivahbandhan.com',
        customer_phone: user.phone,
      },
      order_note: `Vivah Bandhan Subscription: ${plan.name}`,
      return_url: dto.returnUrl,
    });

    const featureLimits = this.parseFeatureLimits(plan);

    // Create a pending subscription entry
    const subscription = this.subscriptionRepository.create({
      userId: user.userId,
      planId: plan.id,
      planName: plan.name,
      amountPaid: amount,
      orderId: orderId,
      paymentSessionId: cashfreeOrder.payment_session_id,
      paymentStatus: PaymentStatus.PENDING,
      status: UserSubscriptionStatus.PENDING_PAYMENT,
      durationDays: plan.duration,
      contactViewsTotal: featureLimits.contactViewsLimit,
      contactViewsUsed: 0,
      contactViewsRemaining: featureLimits.contactViewsLimit,
      chatEnabled: featureLimits.chatEnabled,
      chatMessagesTotal: featureLimits.chatMessagesLimit,
      chatMessagesUsed: 0,
      chatMessagesRemaining: featureLimits.chatMessagesLimit,
      horoscopeViewsTotal: featureLimits.horoscopeViewsLimit,
      horoscopeViewsUsed: 0,
      horoscopeViewsRemaining: featureLimits.horoscopeViewsLimit,
      dailyInterestLimit: featureLimits.dailyInterestLimit,
      viewProfileVisitors: featureLimits.viewProfileVisitors,
      profileBoost: featureLimits.profileBoost,
      prioritySupport: featureLimits.prioritySupport,
      planFeatures: plan.features,
      featureConfig: plan.featureConfig || featureLimits.featureConfig,
      rawPaymentResponse: cashfreeOrder,
    });

    await this.subscriptionRepository.save(subscription);

    return {
      message: 'Payment order created successfully. Proceed with Cashfree checkout.',
      orderId: orderId,
      paymentSessionId: cashfreeOrder.payment_session_id,
      orderAmount: amount,
      currency: 'INR',
      plan: {
        id: plan.id,
        name: plan.name,
        price: plan.price,
        durationDays: plan.duration,
        features: plan.features,
      },
      cashfreeEnvironment: this.cashfreeService['baseUrl'].includes('sandbox')
        ? 'SANDBOX'
        : 'PRODUCTION',
    };
  }

  /**
   * Helper: Activate a zero-price plan directly
   */
  private async activateFreePlan(
    user: User,
    plan: UserSubscriptionPlan,
    orderId: string,
  ) {
    const startDate = new Date();
    const expiryDate = new Date(
      startDate.getTime() + plan.duration * 24 * 60 * 60 * 1000,
    );

    // Expire any existing active subscriptions
    await this.subscriptionRepository.update(
      { userId: user.userId, status: UserSubscriptionStatus.ACTIVE },
      { status: UserSubscriptionStatus.EXPIRED },
    );

    const featureLimits = this.parseFeatureLimits(plan);

    const subscription = this.subscriptionRepository.create({
      userId: user.userId,
      planId: plan.id,
      planName: plan.name,
      amountPaid: 0,
      orderId: orderId,
      paymentStatus: PaymentStatus.PAID,
      status: UserSubscriptionStatus.ACTIVE,
      startDate,
      expiryDate,
      durationDays: plan.duration,
      contactViewsTotal: featureLimits.contactViewsLimit,
      contactViewsUsed: 0,
      contactViewsRemaining: featureLimits.contactViewsLimit,
      chatEnabled: featureLimits.chatEnabled,
      chatMessagesTotal: featureLimits.chatMessagesLimit,
      chatMessagesUsed: 0,
      chatMessagesRemaining: featureLimits.chatMessagesLimit,
      horoscopeViewsTotal: featureLimits.horoscopeViewsLimit,
      horoscopeViewsUsed: 0,
      horoscopeViewsRemaining: featureLimits.horoscopeViewsLimit,
      dailyInterestLimit: featureLimits.dailyInterestLimit,
      viewProfileVisitors: featureLimits.viewProfileVisitors,
      profileBoost: featureLimits.profileBoost,
      prioritySupport: featureLimits.prioritySupport,
      planFeatures: plan.features,
      featureConfig: plan.featureConfig || featureLimits.featureConfig,
    });

    const saved = await this.subscriptionRepository.save(subscription);

    return {
      message: 'Plan activated successfully',
      isFree: true,
      subscription: saved,
    };
  }


  /**
   * Verify Cashfree Payment & Activate Subscription
   */
  async verifyPayment(userId: string, dto: VerifyPaymentDto) {
    const subscription = await this.subscriptionRepository.findOne({
      where: { orderId: dto.orderId, userId },
    });

    if (!subscription) {
      throw new NotFoundException(`Order '${dto.orderId}' not found for this user`);
    }

    // If already active, return state
    if (
      subscription.status === UserSubscriptionStatus.ACTIVE &&
      subscription.paymentStatus === PaymentStatus.PAID
    ) {
      return {
        message: 'Subscription is already active',
        status: subscription.status,
        subscription,
      };
    }

    // Query Cashfree Order status
    const order = await this.cashfreeService.getOrder(dto.orderId);
    const payments = await this.cashfreeService.getOrderPayments(dto.orderId);
    const successfulPayment = payments.find(
      (p) => String(p.payment_status).toUpperCase() === 'SUCCESS',
    );

    const isPaid =
      order.order_status === 'PAID' || successfulPayment !== undefined;

    if (!isPaid) {
      subscription.paymentStatus = PaymentStatus.PENDING;
      subscription.rawPaymentResponse = { order, payments };
      await this.subscriptionRepository.save(subscription);

      return {
        message: `Payment status is ${order.order_status}. Payment not completed yet.`,
        isPaid: false,
        orderStatus: order.order_status,
      };
    }

    const now = new Date();
    const existingActive = await this.subscriptionRepository.findOne({
      where: {
        userId,
        status: UserSubscriptionStatus.ACTIVE,
        expiryDate: MoreThan(now),
      },
      order: { expiryDate: 'DESC' },
    });

    // Mark previous active subscriptions as expired
    await this.subscriptionRepository.update(
      { userId, status: UserSubscriptionStatus.ACTIVE },
      { status: UserSubscriptionStatus.EXPIRED },
    );

    const startDate = now;
    const baseExpiryDate =
      existingActive && existingActive.expiryDate > now
        ? new Date(existingActive.expiryDate)
        : now;
    const expiryDate = new Date(
      baseExpiryDate.getTime() + subscription.durationDays * 24 * 60 * 60 * 1000,
    );

    subscription.status = UserSubscriptionStatus.ACTIVE;
    subscription.paymentStatus = PaymentStatus.PAID;
    subscription.startDate = startDate;
    subscription.expiryDate = expiryDate;
    subscription.transactionId =
      successfulPayment?.cf_payment_id || order.cf_order_id || 'CF_' + Date.now();
    subscription.paymentMethod =
      successfulPayment?.payment_group ||
      successfulPayment?.payment_method?.type ||
      'Online';
    subscription.rawPaymentResponse = { order, payments };

    const activated = await this.subscriptionRepository.save(subscription);

    this.logger.log(
      `[SUBSCRIPTION ACTIVATED] User: ${userId} | Plan: ${subscription.planName} | Order: ${dto.orderId} | Expiry: ${expiryDate.toISOString()}`,
    );

    return {
      message: 'Payment verified and subscription activated successfully!',
      isPaid: true,
      subscription: {
        id: activated.id,
        planName: activated.planName,
        status: activated.status,
        startDate: activated.startDate,
        expiryDate: activated.expiryDate,
        contactViewsRemaining: activated.contactViewsRemaining,
        chatEnabled: activated.chatEnabled,
        chatMessagesRemaining: activated.chatMessagesRemaining,
        horoscopeViewsRemaining: activated.horoscopeViewsRemaining,
        viewProfileVisitors: activated.viewProfileVisitors,
        profileBoost: activated.profileBoost,
        prioritySupport: activated.prioritySupport,
      },
    };
  }

  /**
   * Cashfree Webhook Handler
   */
  async handleWebhook(payload: any) {
    try {
      this.logger.log(`Received Cashfree Webhook: ${JSON.stringify(payload)}`);
      const orderId =
        payload?.data?.order?.order_id || payload?.orderId || payload?.order_id;

      if (!orderId) {
        return { status: 'IGNORED', message: 'No order_id in payload' };
      }

      const subscription = await this.subscriptionRepository.findOne({
        where: { orderId },
      });

      if (!subscription) {
        return { status: 'NOT_FOUND', orderId };
      }

      const paymentStatus =
        payload?.data?.payment?.payment_status || payload?.event;

      if (
        paymentStatus === 'SUCCESS' ||
        String(payload?.type).includes('PAYMENT_SUCCESS')
      ) {
        await this.verifyPayment(subscription.userId, { orderId });
      }

      return { status: 'PROCESSED', orderId };
    } catch (err: any) {
      this.logger.error(`Webhook processing error: ${err.message}`, err.stack);
      return { status: 'ERROR', error: err.message };
    }
  }

  // =========================================================================
  // 3. MATRIMONIAL FEATURE ACCESS & CONSUMPTION ENGINE
  // =========================================================================

  /**
   * Retrieve active subscription and live feature quotas for a user
   */
  async getActiveSubscription(userId: string) {
    const sub = await this.subscriptionRepository.findOne({
      where: {
        userId,
        status: UserSubscriptionStatus.ACTIVE,
      },
      order: { createdAt: 'DESC' },
    });

    if (!sub) {
      const baseConfig = BASE_PLAN_FEATURE_CONFIG;
      return {
        isSubscribed: false,
        planName: 'Base Plan',
        status: 'NONE',
        contactViewsRemaining: 0,
        chatEnabled: false,
        chatsAccess: false,
        horoscopeViewsRemaining: 0,
        monthlyInterestLimit: baseConfig.interestsTotal,
        interestLimit: baseConfig.dailyInterestLimit,
        dailyInterestLimit: baseConfig.dailyInterestLimit,
        viewProfileVisitors: true,
        whoViewedProfileCount: baseConfig.whoViewedProfileCount,
        profilePicsAllowed: baseConfig.profilePicsAllowed,
        profileBoost: false,
        prioritySupport: false,
        featureConfig: baseConfig,
        features: [
          'Short Name Display (DOB Hidden)',
          'Send up to 150 Interests / Month (5 daily)',
          '1 Profile Photo Allowed',
          'Matchmaking Compatibility Score',
          'View up to 25 Profile Visitors',
          'No Direct Contact Number Views',
          'Chats Access: Disabled',
        ],
        quotas: {
          contactViews: { total: 0, used: 0, remaining: 0, isUnlimited: false },
          interests: {
            total: baseConfig.interestsTotal,
            dailyInterestLimit: baseConfig.dailyInterestLimit,
            remaining: baseConfig.interestsTotal,
            isUnlimited: false,
          },
          whoViewedProfileCount: baseConfig.whoViewedProfileCount,
          profilePicsAllowed: baseConfig.profilePicsAllowed,
        },
        permissions: {
          chatsAccess: false,
          chatEnabled: false,
          searchAndFilterVisibility: baseConfig.searchAndFilterVisibility,
          advancedFilters: baseConfig.advancedFilters,
          otherProfileDetailsShow: baseConfig.otherProfileDetailsShow,
          astrologyMatchmaking: baseConfig.astrologyMatchmaking,
          printBioProfile: baseConfig.printBioProfile,
          blockAndReportProfile: baseConfig.blockAndReportProfile,
          assistedMarriage: false,
        },
      };
    }

    // Check if expired
    if (sub.expiryDate && new Date() > new Date(sub.expiryDate)) {
      sub.status = UserSubscriptionStatus.EXPIRED;
      await this.subscriptionRepository.save(sub);

      const baseConfig = BASE_PLAN_FEATURE_CONFIG;
      return {
        isSubscribed: false,
        planName: 'Base Plan',
        status: 'EXPIRED',
        lastPlanName: sub.planName,
        expiredAt: sub.expiryDate,
        contactViewsRemaining: 0,
        chatEnabled: false,
        chatsAccess: false,
        horoscopeViewsRemaining: 0,
        monthlyInterestLimit: baseConfig.interestsTotal,
        interestLimit: baseConfig.dailyInterestLimit,
        dailyInterestLimit: baseConfig.dailyInterestLimit,
        viewProfileVisitors: true,
        whoViewedProfileCount: baseConfig.whoViewedProfileCount,
        profilePicsAllowed: baseConfig.profilePicsAllowed,
        profileBoost: false,
        prioritySupport: false,
        featureConfig: baseConfig,
        quotas: {
          contactViews: { total: 0, used: 0, remaining: 0, isUnlimited: false },
          interests: {
            total: baseConfig.interestsTotal,
            dailyInterestLimit: baseConfig.dailyInterestLimit,
            remaining: 0,
            isUnlimited: false,
          },
          whoViewedProfileCount: baseConfig.whoViewedProfileCount,
          profilePicsAllowed: baseConfig.profilePicsAllowed,
        },
        permissions: {
          chatsAccess: false,
          chatEnabled: false,
          searchAndFilterVisibility: baseConfig.searchAndFilterVisibility,
          advancedFilters: baseConfig.advancedFilters,
          otherProfileDetailsShow: baseConfig.otherProfileDetailsShow,
          astrologyMatchmaking: baseConfig.astrologyMatchmaking,
          printBioProfile: baseConfig.printBioProfile,
          blockAndReportProfile: baseConfig.blockAndReportProfile,
          assistedMarriage: false,
        },
      };
    }

    const featureConfig = (sub.featureConfig ||
      this.getDefaultFeatureConfig(sub.planName)) as PlanFeatureConfig;

    const featuresText = Array.isArray(sub.planFeatures) ? sub.planFeatures.join(' ').toLowerCase() : '';
    const isMonthly = featuresText.includes('month') || featuresText.includes('/ month') || featuresText.includes('monthly');
    const isDaily = featuresText.includes('daily') || featuresText.includes('per day') || featuresText.includes('/ day');

    let usedInterests = 0;
    try {
      const now = new Date();
      const subStartTime = Math.min(
        new Date(sub.createdAt || Date.now()).getTime(),
        new Date(sub.startDate || Date.now()).getTime(),
      );
      // 24 hour buffer backwards to eliminate any timezone / UTC vs local server storage offsets
      const subStartDateWithBuffer = new Date(subStartTime - 24 * 60 * 60 * 1000);
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
      const startDate = isDaily ? startOfToday : subStartDateWithBuffer;

      const rows = await this.userRepository.manager.query(
        "SELECT COUNT(*) as count FROM user_interests WHERE senderUserId = ? AND createdAt >= ? AND status != 'CANCELLED'",
        [userId, startDate],
      );
      usedInterests = rows && rows[0] ? Number(rows[0].count) : 0;
    } catch {
      usedInterests = 0;
    }

    const totalInterests = sub.dailyInterestLimit;
    const remainingInterests =
      totalInterests === -1 ? -1 : Math.max(0, totalInterests - usedInterests);

    const interestQuota = {
      interests: {
        total: totalInterests,
        used: usedInterests,
        remaining: remainingInterests,
        isUnlimited: totalInterests === -1,
      },
      interestsTotal: totalInterests,
      interestsUsed: usedInterests,
      interestsRemaining: remainingInterests,
      ...(isMonthly
        ? {
            monthlyInterestLimit: totalInterests,
            interestsPerMonth: totalInterests,
          }
        : {
            dailyInterestLimit: totalInterests,
            interestLimit: totalInterests,
          }),
    };

    const isPaidPlan = Boolean(
      sub.planName && sub.planName.toLowerCase() !== 'base plan',
    );

    return {
      isSubscribed: isPaidPlan,
      subscriptionId: sub.id,
      planName: sub.planName,
      status: sub.status,
      startDate: sub.startDate,
      expiryDate: sub.expiryDate,
      daysRemaining: Math.max(
        0,
        Math.ceil(
          (new Date(sub.expiryDate).getTime() - Date.now()) /
          (1000 * 60 * 60 * 24),
        ),
      ),
      featureConfig,
      quotas: {
        contactViews: {
          total: sub.contactViewsTotal,
          used: sub.contactViewsUsed,
          remaining: sub.contactViewsRemaining,
          isUnlimited: sub.contactViewsTotal === -1,
        },
        horoscopeViews: {
          total: sub.horoscopeViewsTotal,
          used: sub.horoscopeViewsUsed,
          remaining: sub.horoscopeViewsRemaining,
          isUnlimited: sub.horoscopeViewsTotal === -1,
        },
        whoViewedProfileCount: featureConfig?.whoViewedProfileCount || 50,
        profilePicsAllowed: 1,
        ...interestQuota,
      },
      permissions: {
        chatsAccess: Boolean(sub.chatEnabled),
        chatEnabled: Boolean(sub.chatEnabled),
        searchAndFilterVisibility: Boolean(featureConfig?.searchAndFilterVisibility),
        advancedFilters: Boolean(featureConfig?.advancedFilters),
        otherProfileDetailsShow: Boolean(featureConfig?.otherProfileDetailsShow),
        astrologyMatchmaking: Boolean(featureConfig?.astrologyMatchmaking),
        printBioProfile: Boolean(featureConfig?.printBioProfile),
        blockAndReportProfile: Boolean(featureConfig?.blockAndReportProfile),
        assistedMarriage: Boolean(featureConfig?.assistedMarriage && featureConfig?.assistedMarriage !== 'x'),
        viewProfileVisitors: sub.viewProfileVisitors,
        profileBoost: sub.profileBoost,
        prioritySupport: sub.prioritySupport,
      },
      planFeatures: sub.planFeatures || [],
    };
  }

  /**
   * Unlock & View Contact Number of another Matrimonial User (with quota deduction & deduplication)
   */
  async unlockContact(viewerUserId: string, targetUserId: string) {
    if (viewerUserId === targetUserId) {
      throw new BadRequestException('You cannot unlock your own contact');
    }

    const targetUser = await this.userRepository.findOne({
      where: { userId: targetUserId },
    });

    if (!targetUser) {
      throw new NotFoundException(`Target user '${targetUserId}' not found`);
    }

    // 1. Check if viewer has ALREADY unlocked this user previously
    const alreadyViewed = await this.contactViewRepository.findOne({
      where: { viewerUserId, viewedUserId: targetUserId },
    });

    if (alreadyViewed) {
      return {
        message: 'Contact already unlocked previously. No quota deducted.',
        isAlreadyUnlocked: true,
        quotaDeducted: false,
        contact: {
          userId: targetUser.userId,
          name: `${targetUser.first_name || ''} ${targetUser.last_name || ''}`.trim(),
          phone: targetUser.phone,
          email: targetUser.email || null,
        },
      };
    }

    // 2. Check viewer's active subscription
    const sub = await this.subscriptionRepository.findOne({
      where: {
        userId: viewerUserId,
        status: UserSubscriptionStatus.ACTIVE,
      },
      order: { createdAt: 'DESC' },
    });

    if (!sub || (sub.expiryDate && new Date() > new Date(sub.expiryDate))) {
      throw new ForbiddenException(
        'An active subscription plan is required to view contact details. Please upgrade your plan.',
      );
    }

    // 3. Check remaining contact quota
    const isUnlimited = sub.contactViewsTotal === -1;
    if (!isUnlimited && sub.contactViewsRemaining <= 0) {
      throw new ForbiddenException(
        'You have exhausted all your contact views for this plan. Please upgrade or renew your subscription.',
      );
    }

    // 4. Deduct 1 from contactViewsRemaining (if not unlimited)
    if (!isUnlimited) {
      sub.contactViewsRemaining = Math.max(0, sub.contactViewsRemaining - 1);
      sub.contactViewsUsed = sub.contactViewsUsed + 1;
      await this.subscriptionRepository.save(sub);
    }

    // 5. Record unlock event to prevent future charges for this same profile
    const contactView = this.contactViewRepository.create({
      viewerUserId,
      viewedUserId: targetUserId,
      subscriptionId: sub.id,
    });
    await this.contactViewRepository.save(contactView);

    return {
      message: 'Contact unlocked successfully!',
      isAlreadyUnlocked: false,
      quotaDeducted: !isUnlimited,
      contactViewsRemaining: isUnlimited ? 'Unlimited' : sub.contactViewsRemaining,
      contact: {
        userId: targetUser.userId,
        name: `${targetUser.first_name || ''} ${targetUser.last_name || ''}`.trim(),
        phone: targetUser.phone,
        email: targetUser.email || null,
      },
    };
  }

  /**
   * Unlock & View Horoscope / Kundali Match Report
   */
  async unlockHoroscope(viewerUserId: string, targetUserId: string) {
    if (viewerUserId === targetUserId) {
      throw new BadRequestException('You cannot unlock your own horoscope report');
    }

    const sub = await this.subscriptionRepository.findOne({
      where: {
        userId: viewerUserId,
        status: UserSubscriptionStatus.ACTIVE,
      },
      order: { createdAt: 'DESC' },
    });

    if (!sub || (sub.expiryDate && new Date() > new Date(sub.expiryDate))) {
      throw new ForbiddenException(
        'An active subscription plan is required to view horoscope reports. Please upgrade your plan.',
      );
    }

    const isUnlimited = sub.horoscopeViewsTotal === -1;
    if (!isUnlimited && sub.horoscopeViewsRemaining <= 0) {
      throw new ForbiddenException(
        'You have exhausted all your horoscope match views for this plan.',
      );
    }

    if (!isUnlimited) {
      sub.horoscopeViewsRemaining = Math.max(0, sub.horoscopeViewsRemaining - 1);
      sub.horoscopeViewsUsed = sub.horoscopeViewsUsed + 1;
      await this.subscriptionRepository.save(sub);
    }

    return {
      message: 'Horoscope match report unlocked successfully!',
      quotaDeducted: !isUnlimited,
      horoscopeViewsRemaining: isUnlimited ? 'Unlimited' : sub.horoscopeViewsRemaining,
    };
  }

  /**
   * Check if User is permitted to initiate direct chat
   */
  async canChat(userId: string) {
    const sub = await this.subscriptionRepository.findOne({
      where: {
        userId,
        status: UserSubscriptionStatus.ACTIVE,
      },
      order: { createdAt: 'DESC' },
    });

    if (sub && (!sub.expiryDate || new Date() <= new Date(sub.expiryDate))) {
      if (!sub.chatEnabled) {
        return {
          canChat: false,
          isSubscribed: true,
          planName: sub.planName,
          reason:
            'Direct chat is only available on Premium and Luxor subscription plans. Please upgrade your plan.',
        };
      }

      return {
        canChat: true,
        isSubscribed: true,
        planName: sub.planName,
        isUnlimited: true,
        remaining: 'Unlimited',
      };
    }

    // Free User / Base Plan / Expired: Chat is disabled
    return {
      canChat: false,
      isSubscribed: false,
      planName: 'Base Plan',
      reason:
        'Direct chat is only available on Premium and Luxor subscription plans. Please upgrade your plan to start chatting.',
    };
  }

  /**
   * Validate chat quota before sending a message
   */
  async validateAndConsumeChatQuota(userId: string): Promise<{
    allowed: boolean;
    isSubscribed: boolean;
    planName: string;
    isUnlimited: boolean;
    total: number | string;
    used: number;
    remaining: number | string;
    reason?: string;
  }> {
    const sub = await this.subscriptionRepository.findOne({
      where: {
        userId,
        status: UserSubscriptionStatus.ACTIVE,
      },
      order: { createdAt: 'DESC' },
    });

    if (sub && (!sub.expiryDate || new Date() <= new Date(sub.expiryDate))) {
      if (!sub.chatEnabled) {
        return {
          allowed: false,
          isSubscribed: true,
          planName: sub.planName,
          isUnlimited: false,
          total: 0,
          used: 0,
          remaining: 0,
          reason:
            'Direct chat is only available on Premium and Luxor subscription plans. Please upgrade your plan to continue.',
        };
      }

      return {
        allowed: true,
        isSubscribed: true,
        planName: sub.planName,
        isUnlimited: true,
        total: 'Unlimited',
        used: sub.chatMessagesUsed ?? 0,
        remaining: 'Unlimited',
      };
    }

    // Free / Base Plan users cannot chat
    return {
      allowed: false,
      isSubscribed: false,
      planName: 'Base Plan',
      isUnlimited: false,
      total: 0,
      used: 0,
      remaining: 0,
      reason:
        'Direct chat is only available on Premium and Luxor subscription plans. Please upgrade your plan to start chatting.',
    };
  }

  /**
   * Get User Subscription History / Orders with dynamic interest counts
   */
  async getSubscriptionHistory(userId: string) {
    const subscriptions = await this.subscriptionRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);

    const history = await Promise.all(
      subscriptions.map(async (s) => {
        const featuresText = Array.isArray(s.planFeatures)
          ? s.planFeatures.join(' ').toLowerCase()
          : '';
        const isDaily =
          featuresText.includes('daily') ||
          featuresText.includes('per day') ||
          featuresText.includes('/ day');

        const isActive = s.status === UserSubscriptionStatus.ACTIVE;
        let usedInterests = 0;

        if (isActive) {
          try {
            const now = new Date();
            const subStartTime = Math.min(
              new Date(s.createdAt || Date.now()).getTime(),
              new Date(s.startDate || Date.now()).getTime(),
            );
            const subStartDateWithBuffer = new Date(subStartTime - 24 * 60 * 60 * 1000);
            const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
            const startDate = isDaily ? startOfToday : subStartDateWithBuffer;

            const rows = await this.userRepository.manager.query(
              "SELECT COUNT(*) as count FROM user_interests WHERE senderUserId = ? AND createdAt >= ? AND status != 'CANCELLED'",
              [userId, startDate],
            );
            usedInterests = rows && rows[0] ? Number(rows[0].count) : 0;
          } catch {
            usedInterests = 0;
          }
        } else {
          // For EXPIRED / past subscriptions, count interests that were sent within that specific subscription window
          try {
            const subStart = new Date(s.startDate || s.createdAt);
            const subEnd = s.expiryDate ? new Date(s.expiryDate) : new Date();
            const rows = await this.userRepository.manager.query(
              "SELECT COUNT(*) as count FROM user_interests WHERE senderUserId = ? AND createdAt >= ? AND createdAt <= ? AND status != 'CANCELLED'",
              [userId, subStart, subEnd],
            );
            usedInterests = rows && rows[0] ? Number(rows[0].count) : 0;
          } catch {
            usedInterests = 0;
          }
        }

        const totalInterests = s.dailyInterestLimit;
        const remainingInterests = !isActive
          ? 0
          : totalInterests === -1
          ? -1
          : Math.max(0, totalInterests - usedInterests);

        return {
          id: s.id,
          orderId: s.orderId,
          planName: s.planName,
          amountPaid: s.amountPaid,
          paymentStatus: s.paymentStatus,
          status: s.status,
          startDate: s.startDate,
          expiryDate: s.expiryDate,
          transactionId: s.transactionId,
          paymentMethod: s.paymentMethod,
          contactViewsTotal: s.contactViewsTotal,
          contactViewsRemaining: isActive ? s.contactViewsRemaining : 0,
          chatEnabled: s.chatEnabled,
          interestsTotal: totalInterests,
          interestsUsed: usedInterests,
          interestsRemaining: remainingInterests,
          viewProfileVisitors: s.viewProfileVisitors,
          profileBoost: s.profileBoost,
          prioritySupport: s.prioritySupport,
          horoscopeViewsTotal: s.horoscopeViewsTotal,
          horoscopeViewsRemaining: isActive ? s.horoscopeViewsRemaining : 0,
          planFeatures: s.planFeatures || [],
          createdAt: s.createdAt,
        };
      }),
    );

    return {
      total: subscriptions.length,
      history,
    };
  }
}
