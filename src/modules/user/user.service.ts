import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { User } from './entities/user.entity';
import { RegisterUserDto } from './dto/register-user.dto';
import { LoginUserDto } from './dto/login-user.dto';
import { LoginOtpDto } from './dto/login-otp.dto';
import { VerifyLoginOtpDto } from './dto/verify-login-otp.dto';
import { ChangeUserPasswordDto } from './dto/change-user-password.dto';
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
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly jwtService: JwtService,
    private readonly cloudinaryService: CloudinaryService,
    private readonly smsService: SmsService,
    private readonly notificationService: NotificationService,
  ) { }

  /**
   * Helper: Generate unique matrimonial userId starting with VB + 6 digits (e.g. VB123456)
   */
  private async generateUniqueUserId(): Promise<string> {
    let userId = '';
    let exists = true;
    while (exists) {
      const digits = Math.floor(100000 + Math.random() * 900000);
      userId = `VB${digits}`;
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
    let relativeName = body.relativeName || null;
    let relation = body.relation || null;
    if (body.handledBy) {
      const normalizedHandledBy = body.handledBy.trim().toLowerCase();
      if (normalizedHandledBy !== 'self') {
        if (!body.relativeName || !body.relativeName.trim()) {
          throw new BadRequestException(
            'relativeName is required when profile is handled by a family member',
          );
        }
        if (!body.relation || !body.relation.trim()) {
          throw new BadRequestException(
            'relation is required when profile is handled by a family member (e.g. Father, Mother, Brother, Sister)',
          );
        }
      } else {
        relativeName = null;
        relation = null;
      }
    }

    const hashedPassword = await bcrypt.hash(body.password, 10);
    const userId = await this.generateUniqueUserId();
    const referralCode = await this.generateUniqueReferralCode();

    const livingWithVal =
      body.livingWith !== undefined
        ? body.livingWith
        : body.living_with !== undefined
        ? body.living_with
        : body['living with'];

    const user = this.userRepository.create({
      ...body,
      userId,
      age: calculatedAge,
      referralCode,
      referredBy: null,
      relativeName,
      relation,
      livingWith: livingWithVal ? String(livingWithVal).trim() : null,
      password: hashedPassword,
      email: body.email ? body.email.toLowerCase() : null,
      dateOfBirth: body.dateOfBirth ? new Date(body.dateOfBirth) : null,
      isActive: true,
      profile_status: ProfileStatus.UNVERIFIED,
    });

    const saved = await this.userRepository.save(user);

    return {
      user: this.sanitizeUser(saved),
    };
  }

  /**
   * User login with phone & password
   */
  async login({ phone, password }: LoginUserDto) {
    const user = await this.userRepository.findOne({
      where: { phone },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('User account has been deactivated');
    }

    const isMatch = await bcrypt.compare(password, user.password);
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

    return {
      token,
      user: this.sanitizeUser(user),
    };
  }

  /**
   * Get user profile by matrimonial userId
   */
  async getProfile(userId: string) {
    const user = await this.userRepository.findOne({ where: { userId } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.sanitizeUser(user);
  }

  /**
   * Change user password
   */
  async changePassword(userId: string, dto: ChangeUserPasswordDto) {
    const currentPass = dto.currentPassword || dto.oldPassword;
    if (!currentPass) {
      throw new BadRequestException('Please provide currentPassword or oldPassword');
    }

    const user = await this.userRepository.findOne({
      where: { userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const isMatch = await bcrypt.compare(currentPass, user.password);
    if (!isMatch) {
      throw new BadRequestException('Current password incorrect');
    }

    user.password = await bcrypt.hash(dto.newPassword, 10);
    await this.userRepository.save(user);

    return true;
  }

  /**
   * Send login OTP to phone
   */
  async loginOtp({ phone }: LoginOtpDto) {
    const user = await this.userRepository.findOne({ where: { phone } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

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
  async getUsers(query: UserQueryDto) {
    const { page, limit } = query;

    if (!page || !limit) {
      const users = await this.userRepository.find({
        where: { isActive: true },
        order: { createdAt: 'DESC' },
      });

      return {
        count: users.length,
        users: users.map((u) => this.sanitizeUser(u)),
      };
    }

    const pageNumber = Number(page);
    const limitNumber = Number(limit);
    const skip = (pageNumber - 1) * limitNumber;

    const [users, total] = await this.userRepository.findAndCount({
      where: { isActive: true },
      order: { createdAt: 'DESC' },
      skip,
      take: limitNumber,
    });

    return {
      total,
      page: pageNumber,
      limit: limitNumber,
      totalPages: Math.ceil(total / limitNumber),
      users: users.map((u) => this.sanitizeUser(u)),
    };
  }

  /**
   * List male or female matrimonial profiles with pagination & filters
   */
  async getUsersByGender(gender: UserGender, query: UserQueryDto) {
    const { page, limit, search, city, state, religion, caste, minAge, maxAge } = query;

    const qb = this.userRepository.createQueryBuilder('user')
      .where('user.isActive = :isActive', { isActive: true })
      .andWhere('user.gender = :gender', { gender });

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
      return {
        gender,
        count: users.length,
        users: users.map((u) => this.sanitizeUser(u)),
      };
    }

    const pageNumber = Number(page || 1);
    const limitNumber = Number(limit || 10);
    const skip = (pageNumber - 1) * limitNumber;

    qb.skip(skip).take(limitNumber);

    const [users, total] = await qb.getManyAndCount();

    return {
      gender,
      total,
      page: pageNumber,
      limit: limitNumber,
      totalPages: Math.ceil(total / limitNumber),
      users: users.map((u) => this.sanitizeUser(u)),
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

    // Apply allowed body fields
    Object.keys(body).forEach((key) => {
      if (body[key] !== undefined && body[key] !== null && body[key] !== '') {
        if (key === 'dateOfBirth') {
          user.dateOfBirth = new Date(body.dateOfBirth);
          const autoAge = this.calculateAge(body.dateOfBirth);
          if (autoAge < 18) {
            throw new BadRequestException('User must be at least 18 years old');
          }
          user.age = autoAge;
        } else if (key === 'livingWith' || key === 'living_with' || key === 'living with') {
          user.livingWith = String(body[key]).trim();
        } else {
          user[key] = body[key];
        }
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
