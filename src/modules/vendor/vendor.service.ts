import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Like, Repository, DataSource } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { Vendor } from './entities/vendor.entity';
import { VendorRating } from './entities/vendor-rating.entity';
import { User } from '../user/entities/user.entity';
import {
  VendorSubscription,
  VendorSubscriptionStatus,
} from '../vendor-subscription-plan/entities/vendor-subscription.entity';
import { RegisterVendorDto } from './dto/register-vendor.dto';
import { LoginVendorDto } from './dto/login-vendor.dto';
import { LoginVendorOtpDto } from './dto/login-vendor-otp.dto';
import { VerifyVendorOtpDto } from './dto/verify-vendor-otp.dto';
import { ForgotPasswordVendorDto } from './dto/forgot-password-vendor.dto';
import { VerifyForgotPasswordVendorDto } from './dto/verify-forgot-password-vendor.dto';
import { ResetPasswordVendorDto } from './dto/reset-password-vendor.dto';
import { ChangeVendorPasswordDto } from './dto/change-vendor-password.dto';
import { UpdateVendorDto } from './dto/update-vendor.dto';
import { VendorQueryDto } from './dto/vendor-query.dto';
import { UpdateVendorStatusDto } from './dto/update-vendor-status.dto';
import { RateVendorDto } from './dto/rate-vendor.dto';
import { VendorRatingQueryDto } from './dto/vendor-rating-query.dto';
import { TokenType } from '../../common/enums/token-type.enum';
import { VendorBusinessType } from '../../common/enums/vendor-business-type.enum';
import { VendorStatus } from '../../common/enums/vendor-status.enum';
import { VendorJwtPayload } from './strategies/vendor-jwt.strategy';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { SmsService } from '../sms/sms.service';

@Injectable()
export class VendorService implements OnModuleInit {
  private readonly logger = new Logger(VendorService.name);

  constructor(
    @InjectRepository(Vendor)
    private readonly vendorRepository: Repository<Vendor>,
    @InjectRepository(VendorRating)
    private readonly ratingRepository: Repository<VendorRating>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(VendorSubscription)
    private readonly subscriptionRepository: Repository<VendorSubscription>,
    private readonly jwtService: JwtService,
    private readonly cloudinaryService: CloudinaryService,
    private readonly smsService: SmsService,
    private readonly dataSource: DataSource,
  ) {}

  async onModuleInit() {
    await this.ensureTablesAndColumns();
  }

  /**
   * Helper: Ensure tables and all entity columns exist in MySQL database
   */
  private async ensureTablesAndColumns(): Promise<void> {
    try {
      const cols = await this.dataSource.query('SHOW COLUMNS FROM `vendors`');
      const colNames = (cols || []).map((c: any) => c.Field);

      if (!colNames.includes('galleryImages')) {
        this.logger.log('Adding missing column `galleryImages` to `vendors` table...');
        await this.dataSource.query('ALTER TABLE `vendors` ADD COLUMN `galleryImages` TEXT NULL');
        this.logger.log('Added `galleryImages` column to `vendors` successfully.');
      }
    } catch (err: any) {
      this.logger.warn(`Could not verify vendors columns: ${err.message}`);
    }
  }

  /**
   * Helper: Generate unique vendorId starting with VBVEN + 6 digits (e.g. VBVEN123456)
   */
  private async generateUniqueVendorId(): Promise<string> {
    let vendorId = '';
    let exists = true;
    while (exists) {
      const digits = Math.floor(100000 + Math.random() * 900000);
      vendorId = `VBVEN${digits}`;
      const found = await this.vendorRepository.findOne({ where: { vendorId } });
      if (!found) {
        exists = false;
      }
    }
    return vendorId;
  }

  /**
   * Helper: Strip sensitive password & nonce fields from Vendor entity
   */
  private sanitizeVendor(vendor: Vendor): Partial<Vendor> & {
    originalPrice: number | null;
    offerPrice: number | null;
  } {
    const {
      password,
      loginNonce,
      loginNonceExpiry,
      forgotPasswordNonce,
      forgotPasswordNonceExpiry,
      ...safeVendor
    } = vendor;

    const originalPrice =
      safeVendor.price !== null && safeVendor.price !== undefined
        ? Number(safeVendor.price)
        : null;
    const discountPercentage =
      safeVendor.discountPercentage !== null &&
      safeVendor.discountPercentage !== undefined
        ? Number(safeVendor.discountPercentage)
        : null;
    const offerPrice =
      safeVendor.offerPrice !== null && safeVendor.offerPrice !== undefined
        ? Number(safeVendor.offerPrice)
        : originalPrice !== null && discountPercentage !== null
        ? Math.round(originalPrice * (1 - discountPercentage / 100) * 100) / 100
        : originalPrice;

    return {
      ...safeVendor,
      originalPrice,
      offerPrice,
    };
  }

  /**
   * Helper: Batch-fetch currently active (non-expired) subscription per vendorId
   */
  private async getActiveSubscriptionMap(
    vendorIds: string[],
  ): Promise<Map<string, VendorSubscription>> {
    const map = new Map<string, VendorSubscription>();
    if (!vendorIds || vendorIds.length === 0) {
      return map;
    }

    const subs = await this.subscriptionRepository.find({
      where: {
        vendorId: In(vendorIds),
        status: VendorSubscriptionStatus.ACTIVE,
      },
      order: { createdAt: 'DESC' },
    });

    const now = new Date();
    for (const sub of subs) {
      if (map.has(sub.vendorId)) continue;
      if (sub.expiryDate && now > new Date(sub.expiryDate)) continue;
      map.set(sub.vendorId, sub);
    }

    return map;
  }

  /**
   * Helper: Attach subscription plan fields to a sanitized vendor payload
   */
  private attachVendorSubscription(
    safeVendor: Partial<Vendor>,
    activeSub?: VendorSubscription,
  ) {
    return {
      ...safeVendor,
      subscriptionPlan: activeSub ? activeSub.planName : 'Basic Plan',
      isSubscribed: Boolean(
        activeSub && activeSub.planName.toLowerCase() !== 'basic plan',
      ),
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
            verifiedTag: activeSub.verifiedTag,
            elevatedVisibility: activeSub.elevatedVisibility,
            receiveDirectEnquiries: activeSub.receiveDirectEnquiries,
            offersAndAds: activeSub.offersAndAds,
          }
        : null,
    };
  }

  /**
   * Register a new Vendor
   */
  async register(dto: RegisterVendorDto) {
    const existing = await this.vendorRepository.findOne({
      where: {
        phone: dto.phone,
        business_type: dto.business_type,
      },
    });

    if (existing) {
      throw new ConflictException(
        `This phone number is already registered for business type: ${dto.business_type}`,
      );
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);
    const vendorId = await this.generateUniqueVendorId();

    const vendor = this.vendorRepository.create({
      ...dto,
      vendorId,
      password: hashedPassword,
      email: dto.email ? dto.email.toLowerCase() : null,
      status: VendorStatus.PENDING,
      isActive: true,
    });

    const saved = await this.vendorRepository.save(vendor);

    return {
      message: 'Vendor registered successfully. Please login to continue.',
      vendor: {
        vendorId: saved.vendorId,
        name: saved.name,
        businessName: saved.businessName,
        phone: saved.phone,
        business_type: saved.business_type,
        status: saved.status || VendorStatus.PENDING,
        profileImage: saved.profileImage,
      },
    };
  }

  /**
   * Vendor Login with Phone or Email and Password
   */
  async login(dto: LoginVendorDto) {
    const rawEmail = dto.email?.trim().toLowerCase();
    const rawPhone = dto.phone?.trim();
    const rawIdentifier = dto.identifier?.trim();

    let where: any;
    if (rawEmail) {
      where = { email: rawEmail };
    } else if (rawPhone) {
      where = { phone: rawPhone };
    } else if (rawIdentifier) {
      where = rawIdentifier.includes('@')
        ? { email: rawIdentifier.toLowerCase() }
        : { phone: rawIdentifier };
    } else {
      throw new BadRequestException(
        'Please provide phone number or email address to login',
      );
    }

    if (dto.business_type) {
      where.business_type = dto.business_type;
    }

    const matchingVendors = await this.vendorRepository.find({ where });

    if (!matchingVendors || matchingVendors.length === 0) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (matchingVendors.length > 1 && !dto.business_type) {
      throw new ConflictException({
        success: false,
        message:
          'Multiple businesses found for this account. Please select a business category.',
        businesses: matchingVendors.map((v) => ({
          vendorId: v.vendorId,
          businessName: v.businessName || v.name,
          business_type: v.business_type,
        })),
      });
    }

    const vendor = matchingVendors[0];

    if (vendor.status === VendorStatus.BLOCKED || !vendor.isActive) {
      throw new UnauthorizedException('Vendor account has been blocked or deactivated');
    }

    const isMatch = await bcrypt.compare(dto.password, vendor.password);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload: VendorJwtPayload = {
      sub: vendor.vendorId,
      vendorId: vendor.vendorId,
      phone: vendor.phone,
      business_type: vendor.business_type,
      tokenType: TokenType.VENDOR,
    };

    const token = this.jwtService.sign(payload);

    return {
      message: 'Login successful',
      token,
      vendor: {
        vendorId: vendor.vendorId,
        name: vendor.name,
        businessName: vendor.businessName,
        phone: vendor.phone,
        business_type: vendor.business_type,
        status: vendor.status || VendorStatus.PENDING,
        profileImage: vendor.profileImage,
      },
    };
  }

  private async findSingleVendorForAuth(
    phone: string,
    business_type?: VendorBusinessType,
  ): Promise<Vendor> {
    if (business_type) {
      const vendor = await this.vendorRepository.findOne({
        where: { phone, business_type },
      });
      if (!vendor) {
        throw new NotFoundException(
          `Vendor not registered with this mobile number for business type: ${business_type}`,
        );
      }
      return vendor;
    }

    const vendors = await this.vendorRepository.find({
      where: { phone },
    });

    if (!vendors || vendors.length === 0) {
      throw new NotFoundException('Vendor not registered with this mobile number');
    }

    if (vendors.length > 1) {
      throw new ConflictException({
        success: false,
        message:
          'Multiple businesses found for this mobile number. Please select a business category.',
        businesses: vendors.map((v) => ({
          vendorId: v.vendorId,
          businessName: v.businessName || v.name,
          business_type: v.business_type,
        })),
      });
    }

    return vendors[0];
  }

  /**
   * Send Login OTP to Vendor phone
   */
  async loginOtp(dto: LoginVendorOtpDto) {
    const vendor = await this.findSingleVendorForAuth(
      dto.phone,
      dto.business_type,
    );

    if (vendor.status === VendorStatus.BLOCKED || !vendor.isActive) {
      throw new UnauthorizedException('Vendor account has been blocked or deactivated');
    }

    const otp = Math.floor(1000 + Math.random() * 9000).toString(); // 4-digit OTP
    const expiry = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    vendor.loginNonce = otp;
    vendor.loginNonceExpiry = expiry;
    await this.vendorRepository.save(vendor);

    // Dispatch via Airtel DLT SMS Service
    const smsSent = await this.smsService.sendOtp(dto.phone, otp, 5);
    if (!smsSent) {
      throw new ServiceUnavailableException(
        'Failed to send OTP SMS. Please try again in a moment.',
      );
    }

    return {
      message: 'OTP sent successfully to registered mobile number',
    };
  }

  /**
   * Verify Vendor Login OTP & Issue JWT
   */
  async verifyLoginOtp(dto: VerifyVendorOtpDto) {
    const vendor = await this.findSingleVendorForAuth(
      dto.phone,
      dto.business_type,
    );

    if (vendor.status === VendorStatus.BLOCKED || !vendor.isActive) {
      throw new UnauthorizedException('Vendor account has been blocked or deactivated');
    }

    if (!vendor.loginNonce || vendor.loginNonce !== String(dto.otp).trim()) {
      throw new BadRequestException('Invalid OTP entered');
    }

    if (!vendor.loginNonceExpiry || new Date() > new Date(vendor.loginNonceExpiry)) {
      throw new BadRequestException('OTP has expired. Please request a new one.');
    }

    vendor.loginNonce = null;
    vendor.loginNonceExpiry = null;
    await this.vendorRepository.save(vendor);

    const payload: VendorJwtPayload = {
      sub: vendor.vendorId,
      vendorId: vendor.vendorId,
      phone: vendor.phone,
      business_type: vendor.business_type,
      tokenType: TokenType.VENDOR,
    };

    const token = this.jwtService.sign(payload);

    return {
      message: 'OTP verified successfully',
      token,
      vendor: {
        vendorId: vendor.vendorId,
        name: vendor.name,
        businessName: vendor.businessName,
        phone: vendor.phone,
        business_type: vendor.business_type,
        status: vendor.status || VendorStatus.PENDING,
        profileImage: vendor.profileImage,
      },
    };
  }

  /**
   * Send Forgot Password OTP
   */
  async forgotPassword(dto: ForgotPasswordVendorDto) {
    const vendor = await this.findSingleVendorForAuth(
      dto.phone,
      dto.business_type,
    );

    if (vendor.status === VendorStatus.BLOCKED || !vendor.isActive) {
      throw new UnauthorizedException('Vendor account has been blocked or deactivated');
    }

    const otp = Math.floor(1000 + Math.random() * 9000).toString(); // 4-digit OTP
    const expiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    vendor.forgotPasswordNonce = otp;
    vendor.forgotPasswordNonceExpiry = expiry;
    await this.vendorRepository.save(vendor);

    // Dispatch via Airtel DLT SMS Service
    const smsSent = await this.smsService.sendOtp(dto.phone, otp, 10);
    if (!smsSent) {
      throw new ServiceUnavailableException(
        'Failed to send reset password OTP SMS. Please try again in a moment.',
      );
    }

    return {
      message: 'Reset password OTP sent successfully to registered mobile number',
    };
  }

  /**
   * Verify Forgot Password OTP before setting new password
   */
  async verifyForgotPasswordOtp(dto: VerifyForgotPasswordVendorDto) {
    const vendor = await this.findSingleVendorForAuth(
      dto.phone,
      dto.business_type,
    );

    if (vendor.status === VendorStatus.BLOCKED || !vendor.isActive) {
      throw new UnauthorizedException('Vendor account has been blocked or deactivated');
    }

    if (
      !vendor.forgotPasswordNonce ||
      vendor.forgotPasswordNonce !== String(dto.otp).trim()
    ) {
      throw new BadRequestException('Invalid reset OTP');
    }

    if (
      !vendor.forgotPasswordNonceExpiry ||
      new Date() > new Date(vendor.forgotPasswordNonceExpiry)
    ) {
      throw new BadRequestException('Reset OTP has expired. Please request a new one.');
    }

    return {
      message: 'OTP verified successfully',
      verified: true,
    };
  }

  /**
   * Reset Password with OTP
   */
  async resetPassword(dto: ResetPasswordVendorDto) {
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException(
        'New password and confirm password do not match',
      );
    }

    const vendor = await this.findSingleVendorForAuth(
      dto.phone,
      dto.business_type,
    );

    if (vendor.status === VendorStatus.BLOCKED || !vendor.isActive) {
      throw new UnauthorizedException('Vendor account has been blocked or deactivated');
    }

    if (
      !vendor.forgotPasswordNonce ||
      vendor.forgotPasswordNonce !== String(dto.otp).trim()
    ) {
      throw new BadRequestException('Invalid reset OTP');
    }

    if (
      !vendor.forgotPasswordNonceExpiry ||
      new Date() > new Date(vendor.forgotPasswordNonceExpiry)
    ) {
      throw new BadRequestException('Reset OTP has expired. Please request a new one.');
    }

    vendor.password = await bcrypt.hash(dto.newPassword, 10);
    vendor.forgotPasswordNonce = null;
    vendor.forgotPasswordNonceExpiry = null;
    await this.vendorRepository.save(vendor);

    return {
      message: 'Password reset successfully. You can now login with your new password.',
    };
  }

  /**
   * Change Password (Authenticated Vendor)
   */
  async changePassword(vendorId: string, dto: ChangeVendorPasswordDto) {
    const currentPass = dto.currentPassword ?? dto.oldPassword;
    if (!currentPass || !currentPass.trim()) {
      throw new BadRequestException(
        'Please provide currentPassword or oldPassword for verification',
      );
    }

    if (
      dto.confirmPassword !== undefined &&
      dto.newPassword !== dto.confirmPassword
    ) {
      throw new BadRequestException(
        'New password and confirm password do not match',
      );
    }

    const vendor = await this.vendorRepository.findOne({
      where: { vendorId },
    });

    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    const isPasswordValid = await bcrypt.compare(currentPass, vendor.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    vendor.password = await bcrypt.hash(dto.newPassword, 10);
    await this.vendorRepository.save(vendor);

    return {
      message: 'Password updated successfully',
    };
  }

  /**
   * Get Logged-in Vendor Profile
   */
  async getProfile(vendorId: string) {
    const vendor = await this.vendorRepository.findOne({
      where: { vendorId },
    });

    if (!vendor) {
      throw new NotFoundException('Vendor profile not found');
    }

    const subMap = await this.getActiveSubscriptionMap([vendor.vendorId]);
    return this.attachVendorSubscription(
      this.sanitizeVendor(vendor),
      subMap.get(vendor.vendorId),
    );
  }

  /**
   * Helper: Parse flexible array field (array, JSON string, or comma-separated string)
   */
  private parseArrayField(value: any): string[] | undefined {
    if (value === undefined || value === null) return undefined;
    if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) return [];
      if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (Array.isArray(parsed)) {
            return parsed.map((v) => String(v).trim()).filter(Boolean);
          }
        } catch (e) {
          // fallback to comma separated
        }
      }
      return trimmed.split(',').map((s) => s.trim()).filter(Boolean);
    }
    return undefined;
  }

  /**
   * Update Vendor Profile & Upload Logo/Photo and ID Documents
   */
  async updateVendor(
    vendorId: string,
    dto: UpdateVendorDto,
    fileBuffer?: Buffer,
    idDocumentBuffer?: Buffer,
    galleryFiles?: Express.Multer.File[],
  ) {
    const vendor = await this.vendorRepository.findOne({
      where: { vendorId },
    });

    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    // If phone or business_type is being updated, verify uniqueness
    const newPhone = dto.phone?.trim();
    const newBusinessType = dto.business_type || vendor.business_type;
    if (newPhone && (newPhone !== vendor.phone || newBusinessType !== vendor.business_type)) {
      const duplicate = await this.vendorRepository.findOne({
        where: {
          phone: newPhone,
          business_type: newBusinessType,
        },
      });
      if (duplicate && duplicate.vendorId !== vendorId) {
        throw new ConflictException(
          `Phone number ${newPhone} is already registered for business type: ${newBusinessType}`,
        );
      }
      vendor.phone = newPhone;
    }

    // 1. Upload SINGLE profile image to Cloudinary if fileBuffer provided
    if (fileBuffer) {
      const uploadResult = await this.cloudinaryService.uploadImage(
        fileBuffer,
        'vendors',
      );
      vendor.profileImage = uploadResult.secure_url;
    } else if (dto.profileImage) {
      vendor.profileImage = dto.profileImage;
    }

    // 2. Upload SINGLE ID verification document to Cloudinary if idDocumentBuffer provided
    if (idDocumentBuffer) {
      const docResult = await this.cloudinaryService.uploadImage(
        idDocumentBuffer,
        'vendors/documents',
      );
      vendor.idVerificationDocument = docResult.secure_url;
    } else if (dto.idVerificationDocument || dto.id_verification_document) {
      vendor.idVerificationDocument = dto.idVerificationDocument || dto.id_verification_document;
    }

    // 3. Upload up to 8 GALLERY images to Cloudinary if galleryFiles provided
    if (galleryFiles && galleryFiles.length > 0) {
      const uploadPromises = galleryFiles.slice(0, 8).map((file) =>
        this.cloudinaryService.uploadImage(file.buffer, 'vendors/gallery'),
      );
      const uploadResults = await Promise.all(uploadPromises);
      vendor.galleryImages = uploadResults.map((r) => r.secure_url);
    }

    // Update simple scalar fields
    if (dto.name !== undefined) vendor.name = dto.name;
    if (dto.email !== undefined) {
      vendor.email = dto.email ? dto.email.toLowerCase() : null;
    }
    if (dto.city !== undefined) vendor.city = dto.city;
    if (dto.state !== undefined) vendor.state = dto.state;
    if (dto.address !== undefined) vendor.address = dto.address;
    if (dto.latitude !== undefined) {
      vendor.latitude = dto.latitude !== null ? Number(dto.latitude) : null;
    }
    if (dto.longitude !== undefined) {
      vendor.longitude = dto.longitude !== null ? Number(dto.longitude) : null;
    }
    if (dto.description !== undefined) vendor.description = dto.description;
    if (dto.business_type !== undefined) vendor.business_type = dto.business_type;

    if (dto.businessName !== undefined || dto.business_name !== undefined) {
      vendor.businessName = dto.businessName ?? dto.business_name;
    }

    const incomingOriginalPrice =
      dto.originalPrice !== undefined && dto.originalPrice !== null
        ? Number(dto.originalPrice)
        : dto.price !== undefined && dto.price !== null
        ? Number(dto.price)
        : undefined;

    if (incomingOriginalPrice !== undefined) {
      vendor.price = incomingOriginalPrice;
    }

    const effectiveOriginalPrice =
      vendor.price !== null && vendor.price !== undefined
        ? Number(vendor.price)
        : null;

    const rawDiscount =
      dto.discountPercentage !== undefined
        ? dto.discountPercentage
        : dto.discount_percentage !== undefined
        ? dto.discount_percentage
        : undefined;

    const incomingOfferPrice =
      dto.offerPrice !== undefined && dto.offerPrice !== null
        ? Number(dto.offerPrice)
        : undefined;

    if (incomingOfferPrice !== undefined) {
      if (effectiveOriginalPrice === null || effectiveOriginalPrice <= 0) {
        throw new BadRequestException(
          'Original price must be greater than 0 when setting offerPrice',
        );
      }
      if (incomingOfferPrice > effectiveOriginalPrice) {
        throw new BadRequestException(
          'Offer price cannot be greater than original price',
        );
      }
      vendor.offerPrice = incomingOfferPrice;
      vendor.discountPercentage =
        Math.round(
          ((effectiveOriginalPrice - incomingOfferPrice) /
            effectiveOriginalPrice) *
            100 *
            100,
        ) / 100;
    } else if (rawDiscount !== undefined) {
      if (rawDiscount === null) {
        vendor.discountPercentage = null;
        if (effectiveOriginalPrice !== null) {
          vendor.offerPrice = effectiveOriginalPrice;
        }
      } else {
        const numDiscount = Number(rawDiscount);
        vendor.discountPercentage = numDiscount;
        if (effectiveOriginalPrice !== null) {
          vendor.offerPrice =
            Math.round(
              effectiveOriginalPrice * (1 - numDiscount / 100) * 100,
            ) / 100;
        }
      }
    } else if (incomingOriginalPrice !== undefined) {
      const existingDiscount =
        vendor.discountPercentage !== null &&
        vendor.discountPercentage !== undefined
          ? Number(vendor.discountPercentage)
          : 0;
      vendor.offerPrice =
        Math.round(
          incomingOriginalPrice * (1 - existingDiscount / 100) * 100,
        ) / 100;
    }

    const rawCapacity =
      dto.venueCapacity !== undefined
        ? dto.venueCapacity
        : dto.venue_capacity !== undefined
        ? dto.venue_capacity
        : undefined;
    if (rawCapacity !== undefined) {
      vendor.venueCapacity = rawCapacity === null ? null : Number(rawCapacity);
    }

    if (dto.acConfiguration !== undefined || dto.ac_configuration !== undefined) {
      vendor.acConfiguration =
        dto.acConfiguration !== undefined
          ? dto.acConfiguration
          : dto.ac_configuration;
    }

    if (dto.cateringFoodType !== undefined || dto.catering_food_type !== undefined) {
      vendor.cateringFoodType =
        dto.cateringFoodType ?? dto.catering_food_type ?? null;
    }

    const parsedAmenities = this.parseArrayField(
      dto.amenities ?? dto.amenitiesProvided ?? dto.amenities_provided,
    );
    if (parsedAmenities !== undefined) {
      vendor.amenities = parsedAmenities;
    }

    const parsedFeatures = this.parseArrayField(
      dto.specialFeatures ?? dto.special_features,
    );
    if (parsedFeatures !== undefined) {
      vendor.specialFeatures = parsedFeatures;
    }

    const parsedGallery = this.parseArrayField(dto.galleryImages);
    if (parsedGallery !== undefined) {
      vendor.galleryImages = parsedGallery.slice(0, 8);
    }

    if (dto.isActive !== undefined) vendor.isActive = dto.isActive;
    if (dto.status !== undefined) {
      const lowerStatus = String(dto.status).toLowerCase().trim();
      if (lowerStatus === 'approved' || lowerStatus === 'approve') {
        vendor.status = VendorStatus.APPROVED;
        vendor.isActive = true;
      } else if (lowerStatus === 'blocked' || lowerStatus === 'block') {
        vendor.status = VendorStatus.BLOCKED;
        vendor.isActive = false;
      } else if (lowerStatus === 'rejected' || lowerStatus === 'reject') {
        vendor.status = VendorStatus.REJECTED;
        vendor.isActive = false;
      } else if (lowerStatus === 'pending') {
        vendor.status = VendorStatus.PENDING;
      }
    }

    const updated = await this.vendorRepository.save(vendor);
    return this.sanitizeVendor(updated);
  }

  /**
   * Upload / Update Vendor Profile Image directly
   */
  async uploadProfileImage(vendorId: string, fileBuffer: Buffer) {
    if (!fileBuffer) {
      throw new BadRequestException('Please provide an image file to upload');
    }

    const vendor = await this.vendorRepository.findOne({
      where: { vendorId },
    });

    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    const uploadResult = await this.cloudinaryService.uploadImage(
      fileBuffer,
      'vendors',
    );

    vendor.profileImage = uploadResult.secure_url;
    const updated = await this.vendorRepository.save(vendor);

    return {
      message: 'Profile image uploaded successfully',
      profileImage: updated.profileImage,
    };
  }

  /**
   * Upload / Update Vendor ID Verification Document directly
   */
  async uploadIdDocument(vendorId: string, fileBuffer: Buffer) {
    if (!fileBuffer) {
      throw new BadRequestException('Please provide a document file to upload');
    }

    const vendor = await this.vendorRepository.findOne({
      where: { vendorId },
    });

    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    const uploadResult = await this.cloudinaryService.uploadImage(
      fileBuffer,
      'vendors/documents',
    );

    vendor.idVerificationDocument = uploadResult.secure_url;
    await this.vendorRepository.save(vendor);

    return {
      message: 'ID verification document uploaded successfully',
      idVerificationDocument: vendor.idVerificationDocument,
    };
  }

  /**
   * Upload / Add up to 8 Gallery / Portfolio Images for a Vendor
   */
  async uploadGalleryImages(
    vendorId: string,
    files: Express.Multer.File[],
    replace: boolean = false,
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException(
        'Please provide at least one image file under the "files" field',
      );
    }

    if (files.length > 8) {
      throw new BadRequestException('You can upload a maximum of 8 pictures at once');
    }

    const vendor = await this.vendorRepository.findOne({
      where: { vendorId },
    });

    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    const currentImages: string[] = Array.isArray(vendor.galleryImages)
      ? vendor.galleryImages
      : [];

    if (!replace && currentImages.length + files.length > 8) {
      throw new BadRequestException(
        `Uploading ${files.length} images would exceed the maximum limit of 8 images (current count: ${currentImages.length}). Set replace=true to overwrite or delete existing images.`,
      );
    }

    // Upload all files in parallel to Cloudinary
    const uploadPromises = files.map((file) =>
      this.cloudinaryService.uploadImage(file.buffer, 'vendors/gallery'),
    );

    const uploadResults = await Promise.all(uploadPromises);
    const newImageUrls = uploadResults.map((res) => res.secure_url);

    const updatedImages = replace
      ? newImageUrls.slice(0, 8)
      : [...currentImages, ...newImageUrls].slice(0, 8);

    vendor.galleryImages = updatedImages;
    await this.vendorRepository.save(vendor);

    this.logger.log(
      `[VENDOR GALLERY] Vendor: ${vendorId} uploaded ${newImageUrls.length} images | Total: ${updatedImages.length}/8`,
    );

    return {
      message: `Successfully uploaded ${newImageUrls.length} gallery image(s)`,
      totalImages: updatedImages.length,
      maxAllowed: 8,
      uploadedImages: newImageUrls,
      galleryImages: updatedImages,
    };
  }

  /**
   * Delete one or all gallery images for a vendor
   */
  async deleteGalleryImage(vendorId: string, imageUrl?: string) {
    const vendor = await this.vendorRepository.findOne({
      where: { vendorId },
    });

    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    let currentImages: string[] = Array.isArray(vendor.galleryImages)
      ? vendor.galleryImages
      : [];

    if (imageUrl) {
      const filtered = currentImages.filter((img) => img !== imageUrl.trim());
      if (filtered.length === currentImages.length) {
        throw new NotFoundException('Image URL not found in vendor gallery');
      }
      vendor.galleryImages = filtered;
    } else {
      vendor.galleryImages = [];
    }

    await this.vendorRepository.save(vendor);

    return {
      message: imageUrl
        ? 'Gallery image deleted successfully'
        : 'All gallery images cleared successfully',
      totalImages: (vendor.galleryImages || []).length,
      galleryImages: vendor.galleryImages || [],
    };
  }

  /**
   * Get All Vendors with pagination and filtering
   */
  private resolveOptionalCaller(authHeader?: string): {
    actorType: 'admin' | 'vendor' | 'user' | 'guest';
    actorId?: string;
  } {
    if (!authHeader || typeof authHeader !== 'string') {
      return { actorType: 'guest' };
    }
    const parts = authHeader.trim().split(' ');
    if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') {
      return { actorType: 'guest' };
    }
    const token = parts[1];

    const secrets: Array<{ type: 'admin' | 'vendor' | 'user'; secret: string }> = [
      {
        type: 'admin',
        secret:
          process.env.JWT_ADMIN_SECRET ||
          'vivah_bandhan_super_secret_admin_jwt_key_2026_!@#$%^',
      },
      {
        type: 'vendor',
        secret:
          process.env.JWT_VENDOR_SECRET ||
          'vivah_bandhan_vendor_secret_jwt_key_2026',
      },
      {
        type: 'user',
        secret:
          process.env.JWT_USER_SECRET || 'vivah_bandhan_user_secret_jwt_key_2026',
      },
    ];

    for (const item of secrets) {
      try {
        const payload = this.jwtService.verify(token, { secret: item.secret });
        if (item.type === 'admin' && payload?.tokenType === TokenType.ADMIN) {
          return { actorType: 'admin', actorId: payload.sub || payload.id };
        }
        if (item.type === 'vendor' && payload?.tokenType === TokenType.VENDOR) {
          return {
            actorType: 'vendor',
            actorId: payload.vendorId || payload.sub,
          };
        }
        if (item.type === 'user' && payload?.tokenType === TokenType.USER) {
          return { actorType: 'user', actorId: payload.userId || payload.sub };
        }
      } catch {
        // try next secret
      }
    }

    return { actorType: 'guest' };
  }

  private async getEnquiredVendorIdsForUser(
    userId: string | undefined,
    vendorIds: string[],
  ): Promise<Set<string>> {
    const result = new Set<string>();
    if (!userId || !vendorIds.length) {
      return result;
    }
    try {
      const placeholders = vendorIds.map(() => '?').join(', ');
      const rows = await this.dataSource.query(
        `SELECT DISTINCT vendorId FROM vendor_enquiries WHERE userId = ? AND vendorId IN (${placeholders})`,
        [userId, ...vendorIds],
      );
      for (const row of rows || []) {
        if (row.vendorId) result.add(String(row.vendorId));
      }
    } catch {
      // ignore if table not initialized yet
    }
    return result;
  }

  private applyContactPrivacy(
    vendorPayload: any,
    caller: { actorType: 'admin' | 'vendor' | 'user' | 'guest'; actorId?: string },
    enquiredVendorIds: Set<string>,
  ) {
    const canViewContact =
      caller.actorType === 'admin' ||
      (caller.actorType === 'vendor' &&
        caller.actorId === vendorPayload.vendorId) ||
      enquiredVendorIds.has(vendorPayload.vendorId);

    if (canViewContact) {
      return {
        ...vendorPayload,
        isContactUnlocked: true,
      };
    }

    return {
      ...vendorPayload,
      phone: null,
      email: null,
      isContactUnlocked: false,
    };
  }

  /**
   * Helper: Calculate Haversine distance in kilometers between two coordinates
   */
  private calculateDistanceKm(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const earthRadiusKm = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(earthRadiusKm * c * 100) / 100;
  }

  /**
   * Get all vendors (supports optional pagination, search, filters, and nearest-first geo sorting)
   */
  async getVendors(query: VendorQueryDto, authHeader?: string) {
    const {
      page,
      limit,
      search,
      business_type,
      city,
      state,
      status,
      lat,
      lng,
      radiusKm,
      cateringFoodType,
    } = query;

    const queryBuilder = this.vendorRepository.createQueryBuilder('vendor');
    const businessTypeFilter = business_type || (query as any).businessType;

    if (businessTypeFilter) {
      queryBuilder.andWhere('LOWER(vendor.business_type) = LOWER(:businessTypeFilter)', {
        businessTypeFilter,
      });
    }

    if (city) {
      queryBuilder.andWhere('vendor.city LIKE :city', { city: `%${city}%` });
    }

    if (state) {
      queryBuilder.andWhere('vendor.state LIKE :state', { state: `%${state}%` });
    }

    if (status) {
      queryBuilder.andWhere('vendor.status = :status', { status });
    }

    if (cateringFoodType) {
      queryBuilder.andWhere('vendor.cateringFoodType = :cateringFoodType', {
        cateringFoodType,
      });
    }

    if (search) {
      queryBuilder.andWhere(
        '(vendor.name LIKE :search OR vendor.phone LIKE :search OR vendor.city LIKE :search OR vendor.business_type LIKE :search)',
        { search: `%${search}%` },
      );
    }

    const caller = this.resolveOptionalCaller(authHeader);

    const hasGeoFilter = lat !== undefined && lng !== undefined;

    if (hasGeoFilter) {
      const userLat = Number(lat);
      const userLng = Number(lng);
      const maxRadius = radiusKm !== undefined ? Number(radiusKm) : null;

      const allVendors = await queryBuilder.getMany();

      let withDistance = allVendors.map((vendor) => {
        const distanceKm =
          vendor.latitude !== null &&
          vendor.latitude !== undefined &&
          vendor.longitude !== null &&
          vendor.longitude !== undefined
            ? this.calculateDistanceKm(
                userLat,
                userLng,
                Number(vendor.latitude),
                Number(vendor.longitude),
              )
            : null;
        return { vendor, distanceKm };
      });

      if (maxRadius !== null) {
        withDistance = withDistance.filter(
          (item) => item.distanceKm !== null && item.distanceKm <= maxRadius,
        );
      }

      // Sort closest-first; vendors without coordinates go last
      withDistance.sort((a, b) => {
        if (a.distanceKm === null && b.distanceKm === null) return 0;
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      });

      const total = withDistance.length;
      const pageNumber = page ? Number(page) : null;
      const limitNumber = limit ? Number(limit) : null;

      const pagedItems =
        pageNumber && limitNumber
          ? withDistance.slice((pageNumber - 1) * limitNumber, pageNumber * limitNumber)
          : withDistance;

      const subMap = await this.getActiveSubscriptionMap(
        pagedItems.map((item) => item.vendor.vendorId),
      );
      const enquiredSet =
        caller.actorType === 'user'
          ? await this.getEnquiredVendorIdsForUser(
              caller.actorId,
              pagedItems.map((item) => item.vendor.vendorId),
            )
          : new Set<string>();

      const mappedVendors = pagedItems.map((item) => ({
        ...this.applyContactPrivacy(
          this.attachVendorSubscription(
            this.sanitizeVendor(item.vendor),
            subMap.get(item.vendor.vendorId),
          ),
          caller,
          enquiredSet,
        ),
        distanceKm: item.distanceKm,
      }));

      if (!pageNumber || !limitNumber) {
        return {
          total,
          count: mappedVendors.length,
          vendors: mappedVendors,
        };
      }

      return {
        total,
        page: pageNumber,
        limit: limitNumber,
        totalPages: Math.ceil(total / limitNumber),
        vendors: mappedVendors,
      };
    }

    queryBuilder.orderBy('vendor.createdAt', 'DESC');

    const allMatchingVendors = await queryBuilder.getMany();
    const allSubMap = await this.getActiveSubscriptionMap(
      allMatchingVendors.map((v) => v.vendorId),
    );

    // Sort active Prime Plan (isSubscribed: true) vendors before Basic Plan vendors
    const prioritizedVendors = [...allMatchingVendors].sort((a, b) => {
      const aSub = allSubMap.get(a.vendorId);
      const bSub = allSubMap.get(b.vendorId);
      const aIsPrime = Boolean(
        aSub && aSub.planName.toLowerCase() !== 'basic plan',
      );
      const bIsPrime = Boolean(
        bSub && bSub.planName.toLowerCase() !== 'basic plan',
      );
      if (aIsPrime !== bIsPrime) {
        return aIsPrime ? -1 : 1;
      }
      return 0;
    });

    if (!page || !limit) {
      const enquiredSet =
        caller.actorType === 'user'
          ? await this.getEnquiredVendorIdsForUser(
              caller.actorId,
              prioritizedVendors.map((v) => v.vendorId),
            )
          : new Set<string>();
      return {
        total: prioritizedVendors.length,
        count: prioritizedVendors.length,
        vendors: prioritizedVendors.map((v) =>
          this.applyContactPrivacy(
            this.attachVendorSubscription(
              this.sanitizeVendor(v),
              allSubMap.get(v.vendorId),
            ),
            caller,
            enquiredSet,
          ),
        ),
      };
    }

    const pageNumber = Number(page);
    const limitNumber = Number(limit);
    const skip = (pageNumber - 1) * limitNumber;
    const total = prioritizedVendors.length;
    const vendors = prioritizedVendors.slice(skip, skip + limitNumber);

    const enquiredSet =
      caller.actorType === 'user'
        ? await this.getEnquiredVendorIdsForUser(
            caller.actorId,
            vendors.map((v) => v.vendorId),
          )
        : new Set<string>();

    return {
      total,
      page: pageNumber,
      limit: limitNumber,
      totalPages: Math.ceil(total / limitNumber),
      vendors: vendors.map((v) =>
        this.applyContactPrivacy(
          this.attachVendorSubscription(
            this.sanitizeVendor(v),
            allSubMap.get(v.vendorId),
          ),
          caller,
          enquiredSet,
        ),
      ),
    };
  }

  /**
   * Get all vendors by specific business type (supports optional pagination, search, filters)
   */
  async getVendorsByBusinessType(
    businessType: string,
    query: VendorQueryDto,
    authHeader?: string,
  ) {
    return this.getVendors(
      {
        ...query,
        business_type: businessType as VendorBusinessType,
      },
      authHeader,
    );
  }

  /**
   * Get Single Vendor by ID
   */
  async getVendorById(vendorId: string, authHeader?: string) {
    const vendor = await this.vendorRepository.findOne({
      where: { vendorId },
    });

    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    const caller = this.resolveOptionalCaller(authHeader);
    const subMap = await this.getActiveSubscriptionMap([vendor.vendorId]);
    const enquiredSet =
      caller.actorType === 'user'
        ? await this.getEnquiredVendorIdsForUser(caller.actorId, [
            vendor.vendorId,
          ])
        : new Set<string>();

    return this.applyContactPrivacy(
      this.attachVendorSubscription(
        this.sanitizeVendor(vendor),
        subMap.get(vendor.vendorId),
      ),
      caller,
      enquiredSet,
    );
  }

  /**
   * Delete Vendor
   */
  async deleteVendor(vendorId: string) {
    const vendor = await this.vendorRepository.findOne({
      where: { vendorId },
    });

    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    await this.vendorRepository.remove(vendor);

    return {
      message: 'Vendor deleted successfully',
    };
  }

  /**
   * Update Vendor Status (Approve / Block / Reject / Pending)
   */
  async updateStatus(
    vendorId: string,
    dtoOrStatus: UpdateVendorStatusDto | string | boolean = true,
  ) {
    const vendor = await this.vendorRepository.findOne({
      where: { vendorId },
    });

    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    let targetStatus: string | undefined;
    let explicitIsActive: boolean | undefined;

    if (typeof dtoOrStatus === 'boolean') {
      targetStatus = dtoOrStatus ? VendorStatus.APPROVED : VendorStatus.BLOCKED;
      explicitIsActive = dtoOrStatus;
    } else if (typeof dtoOrStatus === 'string') {
      targetStatus = dtoOrStatus.toLowerCase().trim();
    } else if (typeof dtoOrStatus === 'object' && dtoOrStatus !== null) {
      targetStatus = (
        dtoOrStatus.status ||
        dtoOrStatus.action ||
        dtoOrStatus.profile_status ||
        ''
      )
        .toLowerCase()
        .trim();
      explicitIsActive = dtoOrStatus.isActive;
    }

    let message = 'Vendor status updated successfully';

    if (
      targetStatus === 'approved' ||
      targetStatus === 'approve' ||
      targetStatus === 'verified' ||
      targetStatus === 'verify'
    ) {
      vendor.status = VendorStatus.APPROVED;
      vendor.isActive = true;
      message = 'Vendor approved successfully';
    } else if (
      targetStatus === 'blocked' ||
      targetStatus === 'block' ||
      explicitIsActive === false
    ) {
      vendor.status = VendorStatus.BLOCKED;
      vendor.isActive = false;
      message = 'Vendor blocked successfully';
    } else if (
      targetStatus === 'rejected' ||
      targetStatus === 'reject'
    ) {
      vendor.status = VendorStatus.REJECTED;
      vendor.isActive = false;
      message = 'Vendor rejected successfully';
    } else if (
      targetStatus === 'pending' ||
      targetStatus === 'unverified'
    ) {
      vendor.status = VendorStatus.PENDING;
      message = 'Vendor status set to pending';
    } else if (explicitIsActive === true) {
      vendor.isActive = true;
      if (vendor.status === VendorStatus.BLOCKED) {
        vendor.status = VendorStatus.APPROVED;
      }
      message = 'Vendor unblocked and activated successfully';
    } else {
      vendor.status = VendorStatus.APPROVED;
      vendor.isActive = true;
      message = 'Vendor approved successfully';
    }

    if (explicitIsActive !== undefined) {
      vendor.isActive = explicitIsActive;
    }

    const updated = await this.vendorRepository.save(vendor);

    return {
      message,
      vendor: this.sanitizeVendor(updated),
    };
  }

  /**
   * Alias for backward compatibility
   */
  async verifyVendor(vendorId: string, payload: any = true) {
    return this.updateStatus(vendorId, payload);
  }

  // ---------------- VENDOR RATING & REVIEW SYSTEM ---------------- //

  /**
   * Helper: Recalculate average rating & total count for a vendor
   */
  async recalculateVendorRating(
    vendorId: string,
  ): Promise<{ averageRating: number; totalRatings: number }> {
    const stats = await this.ratingRepository
      .createQueryBuilder('rating')
      .select('AVG(rating.rating)', 'avgRating')
      .addSelect('COUNT(rating.id)', 'totalRatings')
      .where('rating.vendorId = :vendorId', { vendorId })
      .getRawOne();

    const avgRating = stats?.avgRating
      ? Number(parseFloat(stats.avgRating).toFixed(2))
      : 0;
    const totalRatings = stats?.totalRatings
      ? parseInt(stats.totalRatings, 10)
      : 0;

    await this.vendorRepository.update(
      { vendorId },
      {
        averageRating: avgRating,
        totalRatings: totalRatings,
      },
    );

    return { averageRating: avgRating, totalRatings };
  }

  /**
   * Rate a Vendor / Update existing rating (1 rating per user per vendor, overwrites if already rated)
   */
  async rateVendor(userId: string, dto: RateVendorDto, paramVendorId?: string) {
    const targetVendorId = paramVendorId || dto.vendorId;

    if (!targetVendorId) {
      throw new BadRequestException('vendorId is required');
    }

    const vendor = await this.vendorRepository.findOne({
      where: { vendorId: targetVendorId },
    });

    if (!vendor) {
      throw new NotFoundException(
        `Vendor with ID '${targetVendorId}' not found`,
      );
    }

    const user = await this.userRepository.findOne({
      where: { userId },
    });

    if (!user) {
      throw new NotFoundException(`User with ID '${userId}' not found`);
    }

    // Check if rating already exists for this (vendorId, userId)
    let existingRating = await this.ratingRepository.findOne({
      where: {
        vendorId: targetVendorId,
        userId,
      },
    });

    let isUpdated = false;
    if (existingRating) {
      existingRating.rating = Number(dto.rating);
      if (dto.review !== undefined) {
        existingRating.review = dto.review;
      }
      existingRating = await this.ratingRepository.save(existingRating);
      isUpdated = true;
    } else {
      const newRating = this.ratingRepository.create({
        vendorId: targetVendorId,
        userId,
        rating: Number(dto.rating),
        review: dto.review ?? null,
      });
      existingRating = await this.ratingRepository.save(newRating);
    }

    // Recalculate vendor average rating and total ratings
    const updatedStats = await this.recalculateVendorRating(targetVendorId);

    return {
      message: isUpdated
        ? 'Vendor rating updated successfully'
        : 'Vendor rating submitted successfully',
      isUpdated,
      rating: {
        id: existingRating.id,
        vendorId: existingRating.vendorId,
        userId: existingRating.userId,
        rating: Number(existingRating.rating),
        review: existingRating.review,
        createdAt: existingRating.createdAt,
        updatedAt: existingRating.updatedAt,
      },
      vendorStats: {
        vendorId: targetVendorId,
        vendorName: vendor.name,
        businessName: vendor.businessName,
        averageRating: updatedStats.averageRating,
        totalRatings: updatedStats.totalRatings,
      },
    };
  }

  /**
   * Get all ratings across all vendors with pagination
   */
  async getAllRatings(query?: VendorRatingQueryDto) {
    const page = query?.page ? Number(query.page) : 1;
    const limit = query?.limit ? Number(query.limit) : 10;
    const skip = (page - 1) * limit;

    const [ratings, total] = await this.ratingRepository
      .createQueryBuilder('rating')
      .leftJoinAndSelect('rating.user', 'user')
      .leftJoinAndSelect('rating.vendor', 'vendor')
      .orderBy('rating.updatedAt', 'DESC')
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    const formattedRatings = ratings.map((r) => ({
      id: r.id,
      vendorId: r.vendorId,
      vendorName: r.vendor?.name || null,
      businessName: r.vendor?.businessName || null,
      business_type: r.vendor?.business_type || null,
      userId: r.userId,
      userName: r.user
        ? `${r.user.first_name || ''} ${r.user.last_name || ''}`.trim()
        : null,
      userProfilePhoto: r.user?.profilePhoto || null,
      userCity: r.user?.city || null,
      rating: Number(r.rating),
      review: r.review,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));

    return {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      ratings: formattedRatings,
    };
  }

  /**
   * Get all ratings & reviews for a specific vendor with star distribution breakdown and pagination
   */
  async getVendorRatings(vendorId: string, query?: VendorRatingQueryDto) {
    const vendor = await this.vendorRepository.findOne({
      where: { vendorId },
    });

    if (!vendor) {
      throw new NotFoundException(`Vendor with ID '${vendorId}' not found`);
    }

    const page = query?.page ? Number(query.page) : 1;
    const limit = query?.limit ? Number(query.limit) : 10;
    const skip = (page - 1) * limit;

    // Fetch star distribution
    const distributionRaw = await this.ratingRepository
      .createQueryBuilder('rating')
      .select('ROUND(rating.rating)', 'star')
      .addSelect('COUNT(rating.id)', 'count')
      .where('rating.vendorId = :vendorId', { vendorId })
      .groupBy('ROUND(rating.rating)')
      .getRawMany();

    const starDistribution: Record<string, number> = {
      '5_star': 0,
      '4_star': 0,
      '3_star': 0,
      '2_star': 0,
      '1_star': 0,
    };

    distributionRaw.forEach((row) => {
      const star = Math.round(Number(row.star));
      if (star >= 1 && star <= 5) {
        starDistribution[`${star}_star`] = parseInt(row.count, 10);
      }
    });

    const [ratings, total] = await this.ratingRepository
      .createQueryBuilder('rating')
      .leftJoinAndSelect('rating.user', 'user')
      .where('rating.vendorId = :vendorId', { vendorId })
      .orderBy('rating.updatedAt', 'DESC')
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    const formattedRatings = ratings.map((r) => ({
      id: r.id,
      vendorId: r.vendorId,
      userId: r.userId,
      userName: r.user
        ? `${r.user.first_name || ''} ${r.user.last_name || ''}`.trim()
        : null,
      userProfilePhoto: r.user?.profilePhoto || null,
      userCity: r.user?.city || null,
      rating: Number(r.rating),
      review: r.review,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));

    return {
      vendorId,
      vendorName: vendor.name,
      businessName: vendor.businessName,
      business_type: vendor.business_type,
      averageRating: Number(vendor.averageRating || 0),
      totalRatings: Number(vendor.totalRatings || 0),
      starDistribution,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
      ratings: formattedRatings,
    };
  }

  /**
   * Get current logged-in user's rating for a specific vendor
   */
  async getUserRatingForVendor(userId: string, vendorId: string) {
    const rating = await this.ratingRepository.findOne({
      where: {
        vendorId,
        userId,
      },
    });

    if (!rating) {
      return {
        hasRated: false,
        rating: null,
      };
    }

    return {
      hasRated: true,
      rating: {
        id: rating.id,
        vendorId: rating.vendorId,
        userId: rating.userId,
        rating: Number(rating.rating),
        review: rating.review,
        createdAt: rating.createdAt,
        updatedAt: rating.updatedAt,
      },
    };
  }

  /**
   * Delete a user's rating for a vendor and recalculate vendor stats
   */
  async deleteRating(userId: string, vendorId: string) {
    const rating = await this.ratingRepository.findOne({
      where: {
        vendorId,
        userId,
      },
    });

    if (!rating) {
      throw new NotFoundException('Rating not found');
    }

    await this.ratingRepository.remove(rating);

    const updatedStats = await this.recalculateVendorRating(vendorId);

    return {
      message: 'Rating deleted successfully',
      vendorStats: {
        vendorId,
        averageRating: updatedStats.averageRating,
        totalRatings: updatedStats.totalRatings,
      },
    };
  }
}
