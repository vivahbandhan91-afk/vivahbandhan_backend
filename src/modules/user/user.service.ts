import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { User } from './entities/user.entity';
import { UserContactView } from '../user-subscription-plan/entities/user-contact-view.entity';
import {
  UserSubscription,
  UserSubscriptionStatus,
} from '../user-subscription-plan/entities/user-subscription.entity';
import { RegisterUserDto } from './dto/register-user.dto';
import { LoginUserDto } from './dto/login-user.dto';
import { LoginOtpDto } from './dto/login-otp.dto';
import { VerifyLoginOtpDto } from './dto/verify-login-otp.dto';
import { ChangeUserPasswordDto } from './dto/change-user-password.dto';
import { ForgotPasswordUserDto } from './dto/forgot-password-user.dto';
import { VerifyForgotPasswordOtpDto } from './dto/verify-forgot-password-otp.dto';
import { ResetPasswordUserDto } from './dto/reset-password-user.dto';
import { ReportUserDto } from './dto/report-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserQueryDto } from './dto/user-query.dto';
import { ProfileStatus } from '../../common/enums/profile-status.enum';
import { TokenType } from '../../common/enums/token-type.enum';
import { UserGender } from '../../common/enums/user-gender.enum';
import { UserJwtPayload } from './strategies/user-jwt.strategy';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { SmsService } from '../sms/sms.service';
import { NotificationService } from '../notification/notification.service';
import { NotificationType } from '../notification/entities/user-notification.entity';

@Injectable()
export class UserService implements OnModuleInit {
  private readonly logger = new Logger(UserService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(UserContactView)
    private readonly contactViewRepository: Repository<UserContactView>,
    @InjectRepository(UserSubscription)
    private readonly subscriptionRepository: Repository<UserSubscription>,
    private readonly jwtService: JwtService,
    private readonly cloudinaryService: CloudinaryService,
    private readonly smsService: SmsService,
    private readonly notificationService: NotificationService,
  ) {}

  async onModuleInit() {
    try {
      const cols = await this.userRepository.manager.query('SHOW COLUMNS FROM `users`');
      const colNames = (cols || []).map((c: any) => c.Field);
      const missingMigrations: Array<{ name: string; sql: string }> = [
        {
          name: 'incomeCurrency',
          sql: "ALTER TABLE `users` ADD COLUMN `incomeCurrency` VARCHAR(10) NOT NULL DEFAULT 'INR' AFTER `annualIncome`",
        },
        {
          name: 'handledBy',
          sql: 'ALTER TABLE `users` ADD COLUMN `handledBy` VARCHAR(50) NULL',
        },
        {
          name: 'relativeName',
          sql: 'ALTER TABLE `users` ADD COLUMN `relativeName` VARCHAR(100) NULL',
        },
        {
          name: 'relation',
          sql: 'ALTER TABLE `users` ADD COLUMN `relation` VARCHAR(50) NULL',
        },
        {
          name: 'livingWith',
          sql: 'ALTER TABLE `users` ADD COLUMN `livingWith` VARCHAR(100) NULL',
        },
        {
          name: 'educationInstitute',
          sql: 'ALTER TABLE `users` ADD COLUMN `educationInstitute` VARCHAR(150) NULL',
        },
        {
          name: 'country',
          sql: "ALTER TABLE `users` ADD COLUMN `country` VARCHAR(150) NOT NULL DEFAULT 'India'",
        },
      ];
      for (const item of missingMigrations) {
        if (!colNames.includes(item.name)) {
          await this.userRepository.manager.query(item.sql);
          this.logger.log(`Added missing column \`${item.name}\` to \`users\` table.`);
        }
      }

      await this.userRepository.manager.query(`
        CREATE TABLE IF NOT EXISTS user_blocks (
          id INT AUTO_INCREMENT PRIMARY KEY,
          blockerUserId VARCHAR(30) NOT NULL,
          blockedUserId VARCHAR(30) NOT NULL,
          createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY uniq_user_block (blockerUserId, blockedUserId)
        )
      `);
      await this.userRepository.manager.query(`
        CREATE TABLE IF NOT EXISTS user_reports (
          id INT AUTO_INCREMENT PRIMARY KEY,
          reporterUserId VARCHAR(30) NOT NULL,
          reportedUserId VARCHAR(30) NOT NULL,
          reason VARCHAR(200) NOT NULL,
          details TEXT NULL,
          status VARCHAR(30) DEFAULT 'pending',
          createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);
    } catch (err: any) {
      this.logger.warn(
        `Could not ensure user_blocks/user_reports tables: ${err.message}`,
      );
    }
  }

  private async getExcludedBlockedUserIds(userId?: string): Promise<string[]> {
    if (!userId) return [];
    try {
      const rows = await this.userRepository.manager.query(
        'SELECT blockerUserId, blockedUserId FROM user_blocks WHERE blockerUserId = ? OR blockedUserId = ?',
        [userId, userId],
      );
      const excluded = new Set<string>();
      for (const row of rows || []) {
        if (row.blockerUserId && row.blockerUserId !== userId) {
          excluded.add(String(row.blockerUserId));
        }
        if (row.blockedUserId && row.blockedUserId !== userId) {
          excluded.add(String(row.blockedUserId));
        }
      }
      return Array.from(excluded);
    } catch {
      return [];
    }
  }

  /**
   * Helper: Generate unique matrimonial userId starting with KU + 6 digits (e.g. KU123456)
   */
  private async generateUniqueUserId(): Promise<string> {
    let userId = '';
    let exists = true;
    while (exists) {
      const digits = Math.floor(100000 + Math.random() * 900000);
      userId = `KU${digits}`;
      const found = await this.userRepository.findOne({ where: { userId } });
      if (!found) {
        exists = false;
      }
    }
    return userId;
  }

  /**
   * Helper: Generate unique 8-character referral code (e.g. VB9X7K2A)
   */
  private async generateUniqueReferralCode(): Promise<string> {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    let exists = true;
    while (exists) {
      code = '';
      for (let i = 0; i < 8; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      const found = await this.userRepository.findOne({
        where: { referralCode: code },
      });
      if (!found) {
        exists = false;
      }
    }
    return code;
  }

  /**
   * Helper: Calculate exact age from date of birth
   */
  private calculateAge(dob: Date | string): number {
    const birthDate = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (
      monthDiff < 0 ||
      (monthDiff === 0 && today.getDate() < birthDate.getDate())
    ) {
      age--;
    }
    return age;
  }

  /**
   * Helper: Strip sensitive fields from user object
   */
  private sanitizeUser(user: User): Partial<User> {
    const {
      password,
      loginNonce,
      loginNonceExpiry,
      ...safeUser
    } = user;
    return safeUser;
  }

  /**
   * Helper: Strip private PII (phone, email, dateOfBirth) for public/third-party views
   */
  private sanitizePublicUser(
    user: User,
    options?: { includeUnlockedContact?: boolean },
  ): Partial<User> {
    const {
      password,
      loginNonce,
      loginNonceExpiry,
      dateOfBirth,
      phone,
      email,
      ...publicUser
    } = user;

    if (options?.includeUnlockedContact) {
      return {
        ...publicUser,
        phone,
        email,
      };
    }

    return publicUser;
  }

  /**
   * Helper: Batch-fetch currently active (non-expired) subscription per userId
   */
  private async getActiveSubscriptionMap(
    userIds: string[],
  ): Promise<Map<string, UserSubscription>> {
    const map = new Map<string, UserSubscription>();
    if (!userIds || userIds.length === 0) {
      return map;
    }

    const subs = await this.subscriptionRepository.find({
      where: {
        userId: In(userIds),
        status: UserSubscriptionStatus.ACTIVE,
      },
      order: { createdAt: 'DESC' },
    });

    const now = new Date();
    for (const sub of subs) {
      if (map.has(sub.userId)) continue;
      if (sub.expiryDate && now > new Date(sub.expiryDate)) continue;
      map.set(sub.userId, sub);
    }

    return map;
  }

  /**
   * Helper: Attach subscription plan fields to a sanitized user payload
   */
  private attachUserSubscription(
    safeUser: Partial<User>,
    activeSub?: UserSubscription,
    includeDetails = false,
  ) {
    const base = {
      ...safeUser,
      subscriptionPlan: activeSub ? activeSub.planName : 'Base Plan',
      isSubscribed: Boolean(
        activeSub && activeSub.planName.toLowerCase() !== 'base plan',
      ),
    };

    if (!includeDetails) {
      return base;
    }

    return {
      ...base,
      subscription: activeSub
        ? {
            id: activeSub.id,
            planId: activeSub.planId,
            planName: activeSub.planName,
            status: activeSub.status,
            paymentStatus: activeSub.paymentStatus,
            amountPaid: activeSub.amountPaid,
            startDate: activeSub.startDate,
            expiryDate: activeSub.expiryDate,
            durationDays: activeSub.durationDays,
          }
        : null,
    };
  }

  /**
   * Register a new matrimonial user
   */
  async register(body: RegisterUserDto) {
    const existingPhone = await this.userRepository.findOne({
      where: { phone: body.phone },
    });

    if (existingPhone) {
      throw new ConflictException('Phone number already registered');
    }

    if (body.email) {
      const existingEmail = await this.userRepository.findOne({
        where: { email: body.email.toLowerCase() },
      });
      if (existingEmail) {
        throw new ConflictException('Email address already registered');
      }
    }

    // Auto calculate age strictly from dateOfBirth
    if (!body.dateOfBirth) {
      throw new BadRequestException('Date of birth is required');
    }
    const calculatedAge = this.calculateAge(body.dateOfBirth);
    if (calculatedAge < 18) {
      throw new BadRequestException('User must be at least 18 years old to register');
    }

    // Validate Profile Handled By
    let relativeName: string | null = null;
    const normalizedHandledBy = body.handledBy.trim().toLowerCase();
    if (normalizedHandledBy !== 'self') {
      if (!body.relativeName || !body.relativeName.trim()) {
        throw new BadRequestException(
          'relativeName is required when profile is handled by anyone other than Self',
        );
      }
      relativeName = body.relativeName.trim();
    }

    const hashedPassword = await bcrypt.hash(body.password, 10);
    const userId = await this.generateUniqueUserId();
    const referralCode = await this.generateUniqueReferralCode();

    const user = this.userRepository.create({
      first_name: body.first_name,
      last_name: body.last_name,
      dateOfBirth: new Date(body.dateOfBirth),
      gender: body.gender,
      handledBy: body.handledBy,
      phone: body.phone,
      password: hashedPassword,
      userId,
      age: calculatedAge,
      referralCode,
      referredBy: null,
      relativeName,
      relation: null,
      livingWith: null,
      incomeCurrency: 'INR',
      email: body.email ? body.email.toLowerCase() : null,
      isActive: true,
      profile_status: ProfileStatus.UNVERIFIED,
    });

    const saved = await this.userRepository.save(user);

    return {
      user: this.sanitizeUser(saved),
    };
  }

  private ensureUserNotBlocked(user: User): void {
    if (user.profile_status === ProfileStatus.BLOCKED || !user.isActive) {
      throw new ForbiddenException(
        'Your account has been blocked by the administrator. Please contact support@kalyanutsav.com.',
      );
    }
  }

  /**
   * User login with phone or email & password
   */
  async login(dto: LoginUserDto) {
    const rawEmail = dto.email?.trim().toLowerCase();
    const rawPhone = dto.phone?.trim();
    const rawIdentifier = dto.identifier?.trim();

    let user: User | null = null;

    if (rawEmail) {
      user = await this.userRepository.findOne({ where: { email: rawEmail } });
    } else if (rawPhone) {
      user = await this.userRepository.findOne({ where: { phone: rawPhone } });
    } else if (rawIdentifier) {
      if (rawIdentifier.includes('@')) {
        user = await this.userRepository.findOne({
          where: { email: rawIdentifier.toLowerCase() },
        });
      } else {
        user = await this.userRepository.findOne({
          where: { phone: rawIdentifier },
        });
      }
    } else {
      throw new BadRequestException(
        'Please provide phone number or email address to login',
      );
    }

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    this.ensureUserNotBlocked(user);

    const isMatch = await bcrypt.compare(dto.password, user.password);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload: UserJwtPayload = {
      sub: user.userId,
      userId: user.userId,
      phone: user.phone,
      tokenType: TokenType.USER,
    };

    const token = this.jwtService.sign(payload);
    const subMap = await this.getActiveSubscriptionMap([user.userId]);
    const activeSub = subMap.get(user.userId);

    return {
      token,
      user: this.attachUserSubscription(this.sanitizeUser(user), activeSub, true),
    };
  }

  /**
   * Get user profile by matrimonial userId
   */
  async getProfile(
    userId: string,
    caller?: { actorType?: 'user' | 'admin'; userId?: string },
  ) {
    const user = await this.userRepository.findOne({ where: { userId } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const subMap = await this.getActiveSubscriptionMap([user.userId]);
    const activeSub = subMap.get(user.userId);

    // Full sanitized profile + subscription details only for Admin or self-lookup
    if (
      caller?.actorType === 'admin' ||
      (caller?.userId && caller.userId === user.userId)
    ) {
      return this.attachUserSubscription(this.sanitizeUser(user), activeSub, true);
    }

    // For another member, reveal phone/email only if already unlocked via subscription
    let isContactUnlocked = false;
    if (caller?.userId) {
      const unlocked = await this.contactViewRepository.findOne({
        where: {
          viewerUserId: caller.userId,
          viewedUserId: user.userId,
        },
      });
      isContactUnlocked = Boolean(unlocked);
    }

    return this.attachUserSubscription(
      this.sanitizePublicUser(user, {
        includeUnlockedContact: isContactUnlocked,
      }),
      activeSub,
      false,
    );
  }

  /**
   * Change user password
   */
  async changePassword(userId: string, dto: ChangeUserPasswordDto) {
    const currentPass = dto.currentPassword ?? dto.oldPassword;
    if (!currentPass || !currentPass.trim()) {
      throw new BadRequestException(
        'Please provide currentPassword or oldPassword for verification',
      );
    }

    const user = await this.userRepository.findOne({
      where: { userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const isPasswordValid = await bcrypt.compare(currentPass, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    user.password = await bcrypt.hash(dto.newPassword, 10);
    await this.userRepository.save(user);

    return true;
  }

  /**
   * Send Forgot Password OTP to User mobile number
   */
  async forgotPassword({ phone }: ForgotPasswordUserDto) {
    const user = await this.userRepository.findOne({ where: { phone } });

    if (!user) {
      throw new NotFoundException('User not found with this mobile number');
    }

    this.ensureUserNotBlocked(user);

    const otp = Math.floor(1000 + Math.random() * 9000).toString();
    const expiry = new Date(Date.now() + 5 * 60 * 1000);

    user.loginNonce = otp;
    user.loginNonceExpiry = expiry;
    await this.userRepository.save(user);

    const smsSent = await this.smsService.sendOtp(phone, otp, 5);
    if (!smsSent) {
      throw new ServiceUnavailableException(
        'Failed to send OTP SMS. Please try again in a moment.',
      );
    }

    return {
      message: 'Reset password OTP sent successfully to registered mobile number',
    };
  }

  /**
   * Verify Forgot Password OTP before showing new/confirm password inputs
   */
  async verifyForgotPasswordOtp({ phone, otp }: VerifyForgotPasswordOtpDto) {
    const user = await this.userRepository.findOne({ where: { phone } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    this.ensureUserNotBlocked(user);

    if (!user.loginNonce || user.loginNonce !== String(otp).trim()) {
      throw new BadRequestException('Invalid OTP');
    }

    if (!user.loginNonceExpiry || new Date() > new Date(user.loginNonceExpiry)) {
      throw new BadRequestException('OTP expired');
    }

    return {
      message: 'OTP verified successfully',
      verified: true,
    };
  }

  /**
   * Reset User password using OTP + newPassword + confirmPassword
   */
  async resetPassword(dto: ResetPasswordUserDto) {
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException(
        'New password and confirm password do not match',
      );
    }

    const user = await this.userRepository.findOne({ where: { phone: dto.phone } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    this.ensureUserNotBlocked(user);

    if (!user.loginNonce || user.loginNonce !== String(dto.otp).trim()) {
      throw new BadRequestException('Invalid OTP');
    }

    if (!user.loginNonceExpiry || new Date() > new Date(user.loginNonceExpiry)) {
      throw new BadRequestException('OTP expired');
    }

    user.password = await bcrypt.hash(dto.newPassword, 10);
    user.loginNonce = null;
    user.loginNonceExpiry = null;
    await this.userRepository.save(user);

    return {
      message: 'Password reset successfully',
    };
  }

  /**
   * Send login OTP to phone
   */
  async loginOtp({ phone }: LoginOtpDto) {
    const user = await this.userRepository.findOne({ where: { phone } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    this.ensureUserNotBlocked(user);

    const otp = Math.floor(1000 + Math.random() * 9000).toString(); // 4-digit OTP
    const expiry = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    user.loginNonce = otp;
    user.loginNonceExpiry = expiry;
    await this.userRepository.save(user);

    // Dispatch via Airtel DLT SMS Service
    const smsSent = await this.smsService.sendOtp(phone, otp, 5);
    if (!smsSent) {
      throw new ServiceUnavailableException(
        'Failed to send OTP SMS. Please try again in a moment.',
      );
    }

    return {
      message: 'OTP sent successfully to your registered mobile number',
    };
  }

  /**
   * Verify login OTP & issue JWT
   */
  async verifyLoginOtp({ phone, otp }: VerifyLoginOtpDto) {
    const user = await this.userRepository.findOne({ where: { phone } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    this.ensureUserNotBlocked(user);

    if (!user.loginNonce || user.loginNonce !== String(otp).trim()) {
      throw new BadRequestException('Invalid OTP');
    }

    if (!user.loginNonceExpiry || new Date() > new Date(user.loginNonceExpiry)) {
      throw new BadRequestException('OTP expired');
    }

    user.loginNonce = null;
    user.loginNonceExpiry = null;
    await this.userRepository.save(user);

    const payload: UserJwtPayload = {
      sub: user.userId,
      userId: user.userId,
      phone: user.phone,
      tokenType: TokenType.USER,
    };

    const token = this.jwtService.sign(payload);

    return {
      token,
      user: {
        userId: user.userId,
        isActive: user.isActive,
        first_name: user.first_name,
        last_name: user.last_name,
        phone: user.phone,
        profilePhoto: user.profilePhoto,
      },
    };
  }

  /**
   * List all users (with optional pagination)
   */
  async getUsers(
    query: UserQueryDto,
    caller?: { actorType?: 'user' | 'admin'; userId?: string },
  ) {
    const { page, limit } = query;
    const isAdminCaller = caller?.actorType === 'admin';
    const excludedIds =
      !isAdminCaller && caller?.userId
        ? await this.getExcludedBlockedUserIds(caller.userId)
        : [];
    const whereClause: any = { isActive: true };
    if (excludedIds.length > 0) {
      whereClause.userId = Not(In(excludedIds));
    }

    const mapUsers = async (list: User[]) => {
      const subMap = await this.getActiveSubscriptionMap(list.map((u) => u.userId));
      return list.map((u) =>
        this.attachUserSubscription(
          isAdminCaller ? this.sanitizeUser(u) : this.sanitizePublicUser(u),
          subMap.get(u.userId),
          isAdminCaller,
        ),
      );
    };

    if (!page || !limit) {
      const users = await this.userRepository.find({
        where: whereClause,
        order: { createdAt: 'DESC' },
      });

      return {
        count: users.length,
        users: await mapUsers(users),
      };
    }

    const pageNumber = Number(page);
    const limitNumber = Number(limit);
    const skip = (pageNumber - 1) * limitNumber;

    const [users, total] = await this.userRepository.findAndCount({
      where: whereClause,
      order: { createdAt: 'DESC' },
      skip,
      take: limitNumber,
    });

    return {
      total,
      page: pageNumber,
      limit: limitNumber,
      totalPages: Math.ceil(total / limitNumber),
      users: await mapUsers(users),
    };
  }

  /**
   * List male or female matrimonial profiles with pagination & filters
   */
  async getUsersByGender(
    gender: UserGender,
    query: UserQueryDto,
    caller?: { actorType?: 'user' | 'admin'; userId?: string },
  ) {
    const { page, limit, search, city, state, country, religion, caste, minAge, maxAge } = query;

    const qb = this.userRepository.createQueryBuilder('user')
      .where('user.isActive = :isActive', { isActive: true })
      .andWhere('user.gender = :gender', { gender });

    if (caller?.actorType !== 'admin' && caller?.userId) {
      const excludedIds = await this.getExcludedBlockedUserIds(caller.userId);
      if (excludedIds.length > 0) {
        qb.andWhere('user.userId NOT IN (:...excludedIds)', { excludedIds });
      }
    }

    if (search && search.trim()) {
      const term = `%${search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(user.first_name) LIKE :term OR LOWER(user.last_name) LIKE :term OR LOWER(user.userId) LIKE :term OR LOWER(user.city) LIKE :term OR LOWER(user.caste) LIKE :term OR LOWER(user.profession) LIKE :term)',
        { term },
      );
    }

    if (city && city.trim()) {
      qb.andWhere('LOWER(user.city) LIKE :city', { city: `%${city.trim().toLowerCase()}%` });
    }

    if (state && state.trim()) {
      qb.andWhere('LOWER(user.state) LIKE :state', { state: `%${state.trim().toLowerCase()}%` });
    }

    if (country && country.trim()) {
      qb.andWhere('LOWER(user.country) LIKE :country', { country: `%${country.trim().toLowerCase()}%` });
    }

    if (religion && religion.trim()) {
      qb.andWhere('LOWER(user.religion) = LOWER(:religion)', { religion: religion.trim() });
    }

    if (caste && caste.trim()) {
      qb.andWhere('LOWER(user.caste) LIKE :caste', { caste: `%${caste.trim().toLowerCase()}%` });
    }

    if (minAge) {
      qb.andWhere('user.age >= :minAge', { minAge: Number(minAge) });
    }

    if (maxAge) {
      qb.andWhere('user.age <= :maxAge', { maxAge: Number(maxAge) });
    }

    qb.orderBy('user.createdAt', 'DESC');

    if (!page && !limit) {
      const users = await qb.getMany();
      const subMap = await this.getActiveSubscriptionMap(users.map((u) => u.userId));
      return {
        gender,
        count: users.length,
        users: users.map((u) =>
          this.attachUserSubscription(this.sanitizePublicUser(u), subMap.get(u.userId), false),
        ),
      };
    }

    const pageNumber = Number(page || 1);
    const limitNumber = Number(limit || 10);
    const skip = (pageNumber - 1) * limitNumber;

    qb.skip(skip).take(limitNumber);

    const [users, total] = await qb.getManyAndCount();
    const subMap = await this.getActiveSubscriptionMap(users.map((u) => u.userId));

    return {
      gender,
      total,
      page: pageNumber,
      limit: limitNumber,
      totalPages: Math.ceil(total / limitNumber),
      users: users.map((u) =>
        this.attachUserSubscription(this.sanitizePublicUser(u), subMap.get(u.userId), false),
      ),
    };
  }

  private async assertBlockAndReportPermission(userId: string): Promise<void> {
    const subMap = await this.getActiveSubscriptionMap([userId]);
    const activeSub = subMap.get(userId);
    const isPaid = Boolean(
      activeSub && activeSub.planName.toLowerCase() !== 'base plan',
    );
    const allowed =
      isPaid && Boolean(activeSub?.featureConfig?.blockAndReportProfile ?? true);
    if (!allowed) {
      throw new ForbiddenException(
        'Block & Report feature is available only on Premium and Luxor plans. Please upgrade your subscription.',
      );
    }
  }

  async blockUser(blockerUserId: string, targetUserId: string) {
    const cleanTarget = String(targetUserId || '').trim();
    if (!cleanTarget || blockerUserId === cleanTarget) {
      throw new BadRequestException('Invalid target userId');
    }
    await this.assertBlockAndReportPermission(blockerUserId);

    const target = await this.userRepository.findOne({
      where: { userId: cleanTarget },
      select: ['userId'],
    });
    if (!target) {
      throw new NotFoundException('Target user not found');
    }

    await this.userRepository.manager.query(
      'INSERT IGNORE INTO user_blocks (blockerUserId, blockedUserId, createdAt) VALUES (?, ?, ?)',
      [blockerUserId, cleanTarget, new Date()],
    );

    return {
      message: 'User blocked successfully',
      blockedUserId: cleanTarget,
    };
  }

  async unblockUser(blockerUserId: string, targetUserId: string) {
    const cleanTarget = String(targetUserId || '').trim();
    await this.userRepository.manager.query(
      'DELETE FROM user_blocks WHERE blockerUserId = ? AND blockedUserId = ?',
      [blockerUserId, cleanTarget],
    );
    return {
      message: 'User unblocked successfully',
      unblockedUserId: cleanTarget,
    };
  }

  async getBlockedUsers(blockerUserId: string) {
    const rows = await this.userRepository.manager.query(
      'SELECT blockedUserId, createdAt FROM user_blocks WHERE blockerUserId = ? ORDER BY createdAt DESC',
      [blockerUserId],
    );
    const blockedIds = (rows || []).map((r: any) => r.blockedUserId);
    const users = blockedIds.length
      ? await this.userRepository.find({
          where: { userId: In(blockedIds) },
          select: ['userId', 'first_name', 'last_name', 'profilePhoto', 'city'],
        })
      : [];
    const userMap = new Map(users.map((u) => [u.userId, u]));
    return {
      total: (rows || []).length,
      blockedUsers: (rows || []).map((r: any) => ({
        userId: r.blockedUserId,
        blockedAt: r.createdAt,
        user: userMap.get(r.blockedUserId) || null,
      })),
    };
  }

  async reportUser(
    reporterUserId: string,
    targetUserId: string,
    dto: ReportUserDto,
  ) {
    const cleanTarget = String(targetUserId || '').trim();
    if (!cleanTarget || reporterUserId === cleanTarget) {
      throw new BadRequestException('Invalid target userId');
    }
    await this.assertBlockAndReportPermission(reporterUserId);

    const target = await this.userRepository.findOne({
      where: { userId: cleanTarget },
      select: ['userId'],
    });
    if (!target) {
      throw new NotFoundException('Target user not found');
    }

    await this.userRepository.manager.query(
      'INSERT INTO user_reports (reporterUserId, reportedUserId, reason, details, status, createdAt) VALUES (?, ?, ?, ?, ?, ?)',
      [
        reporterUserId,
        cleanTarget,
        dto.reason,
        dto.details || null,
        'pending',
        new Date(),
      ],
    );

    return {
      message: 'User reported successfully',
      reportedUserId: cleanTarget,
    };
  }

  /**
   * Update user profile & upload profile photo if provided
   */
  async updateUser(
    userId: string,
    body: UpdateUserDto,
    profilePhotoBuffer?: Buffer,
  ) {
    const user = await this.userRepository.findOne({
      where: { userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Upload to Cloudinary if file provided
    if (profilePhotoBuffer) {
      const uploadResult = await this.cloudinaryService.uploadImage(
        profilePhotoBuffer,
        'users',
      );
      user.profilePhoto = uploadResult.secure_url;
    }

    // Apply allowed body fields (supporting clearing optional fields with "" or null)
    const clearableFields = new Set([
      'last_name',
      'height',
      'motherTongue',
      'religion',
      'caste',
      'subCaste',
      'horoscope',
      'foodPreference',
      'smokingDrinkingHabit',
      'fitnessRoutine',
      'facebookLink',
      'instagramLink',
      'education',
      'educationInstitute',
      'profession',
      'annualIncome',
      'city',
      'state',
      'aboutMe',
      'relativeName',
      'relation',
      'livingWith',
      'living_with',
      'living with',
    ]);

    Object.keys(body).forEach((key) => {
      const val = body[key];
      if (val === undefined) return;

      if (val === null || val === '') {
        if (key === 'country') {
          user.country = 'India';
        } else if (clearableFields.has(key)) {
          if (key === 'livingWith' || key === 'living_with' || key === 'living with') {
            user.livingWith = null;
          } else {
            user[key] = null;
          }
        }
        return;
      }

      if (key === 'dateOfBirth') {
        user.dateOfBirth = new Date(body.dateOfBirth);
        const autoAge = this.calculateAge(body.dateOfBirth);
        if (autoAge < 18) {
          throw new BadRequestException('User must be at least 18 years old');
        }
        user.age = autoAge;
      } else if (key === 'livingWith' || key === 'living_with' || key === 'living with') {
        user.livingWith = String(val).trim();
      } else if (key === 'incomeCurrency') {
        user.incomeCurrency = String(val).trim().toUpperCase();
      } else {
        user[key] = val;
      }
    });

    // Validate Profile Handled By if updated or present
    const targetHandledBy =
      body.handledBy !== undefined ? body.handledBy : user.handledBy;
    if (targetHandledBy) {
      const normalized = targetHandledBy.trim().toLowerCase();
      if (normalized !== 'self') {
        const targetRelativeName =
          body.relativeName !== undefined ? body.relativeName : user.relativeName;
        const targetRelation =
          body.relation !== undefined ? body.relation : user.relation;

        if (!targetRelativeName || !targetRelativeName.trim()) {
          throw new BadRequestException(
            'relativeName is required when profile is handled by a family member',
          );
        }
        if (!targetRelation || !targetRelation.trim()) {
          throw new BadRequestException(
            'relation is required when profile is handled by a family member (e.g. Father, Mother, Brother, Sister)',
          );
        }
      } else {
        // If profile is handled by Self, remove previous relative details from DB
        user.relativeName = null;
        user.relation = null;
      }
    }

    const updated = await this.userRepository.save(user);
    return this.sanitizeUser(updated);
  }

  /**
   * Update profile status (verified, active, suspended, etc.)
   */
  async updateProfileStatus(userId: string, profileStatus: ProfileStatus) {
    const user = await this.userRepository.findOne({
      where: { userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    user.profile_status = profileStatus;

    const updated = await this.userRepository.save(user);

    const statusMessage =
      profileStatus === ProfileStatus.VERIFIED
        ? 'Your matrimonial profile has been verified and approved by Admin.'
        : profileStatus === ProfileStatus.BLOCKED
        ? 'Your matrimonial profile has been blocked by Admin. Please contact support.'
        : 'Your matrimonial profile status has been updated to unverified by Admin.';

    await this.notificationService.createNotification({
      userId: updated.userId,
      type: NotificationType.PROFILE_STATUS_UPDATED,
      title:
        profileStatus === ProfileStatus.VERIFIED
          ? 'Profile Approved by Admin'
          : 'Profile Status Updated by Admin',
      message: statusMessage,
      referenceId: `profile_status_${updated.userId}_${profileStatus}`,
      redirectUrl: '/profile',
    });

    return {
      userId: updated.userId,
      first_name: updated.first_name,
      last_name: updated.last_name,
      profile_status: updated.profile_status,
    };
  }
}
