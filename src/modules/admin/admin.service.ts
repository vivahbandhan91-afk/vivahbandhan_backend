import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { Admin } from './entities/admin.entity';
import { AdminLoginDto } from './dto/admin-login.dto';
import { CreateAdminDto } from './dto/create-admin.dto';
import { UpdateAdminDto } from './dto/update-admin.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { RestorePasswordDto } from './dto/restore-password.dto';
import { AdminRole } from '../../common/enums/admin-role.enum';
import { TokenType } from '../../common/enums/token-type.enum';
import { AdminJwtPayload } from './strategies/admin-jwt.strategy';
import { MailService } from '../mail/mail.service';

@Injectable()
export class AdminService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdminService.name);
  private readonly OTP_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
  private readonly OTP_MAX_ATTEMPTS = 5;

  constructor(
    @InjectRepository(Admin)
    private readonly adminRepository: Repository<Admin>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly mailService: MailService,
    private readonly dataSource: DataSource,
  ) {}

  private async enforceAdminOtpRateLimit(rateKey: string): Promise<void> {
    try {
      await this.dataSource.query(`
        CREATE TABLE IF NOT EXISTS otp_rate_limits (
          phone VARCHAR(150) PRIMARY KEY,
          attempts INT NOT NULL DEFAULT 1,
          windowStart DATETIME NOT NULL
        )
      `);
      const now = new Date();
      const rows = await this.dataSource.query(
        'SELECT attempts, windowStart FROM otp_rate_limits WHERE phone = ?',
        [rateKey],
      );

      if (rows && rows.length > 0) {
        const record = rows[0];
        const windowStart = new Date(record.windowStart);
        const elapsed = now.getTime() - windowStart.getTime();

        if (elapsed < this.OTP_WINDOW_MS) {
          if (Number(record.attempts) >= this.OTP_MAX_ATTEMPTS) {
            throw new HttpException(
              'Too many OTP requests or attempts. Please try again after 15 minutes.',
              HttpStatus.TOO_MANY_REQUESTS,
            );
          }
          await this.dataSource.query(
            'UPDATE otp_rate_limits SET attempts = attempts + 1 WHERE phone = ?',
            [rateKey],
          );
          return;
        }
      }

      await this.dataSource.query(
        `INSERT INTO otp_rate_limits (phone, attempts, windowStart)
         VALUES (?, 1, ?)
         ON DUPLICATE KEY UPDATE attempts = 1, windowStart = VALUES(windowStart)`,
        [rateKey, now],
      );
    } catch (err: any) {
      if (err instanceof HttpException) {
        throw err;
      }
      this.logger.warn(`Admin OTP rate limit check skipped: ${err.message}`);
    }
  }

  /**
   * Generate smaller unique admin ID starting with ADM-
   */
  private async generateUniqueAdminId(): Promise<string> {
    let id = '';
    let exists = true;
    while (exists) {
      const random = Math.floor(100000 + Math.random() * 900000); // 6-digit number
      id = `ADM-${random}`;
      const found = await this.adminRepository.findOne({ where: { id } });
      if (!found) {
        exists = false;
      }
    }
    return id;
  }

  /**
   * Seed default super admin on bootstrap if no admin exists
   */
  async onApplicationBootstrap() {
    try {
      const count = await this.adminRepository.count();
      if (count === 0) {
        const defaultName = this.configService.get<string>(
          'defaultAdmin.name',
          'Super Admin',
        );
        const defaultEmail = this.configService.get<string>(
          'defaultAdmin.email',
          'admin@vivahbandhan.com',
        );
        const defaultPassword = this.configService.get<string>(
          'defaultAdmin.password',
          'Admin@123456',
        );

        const hashedPassword = await bcrypt.hash(defaultPassword, 10);

        const superAdmin = this.adminRepository.create({
          id: 'ADM-100001',
          name: defaultName,
          email: defaultEmail.toLowerCase(),
          password: hashedPassword,
          role: AdminRole.SUPER_ADMIN,
          isActive: true,
        });

        await this.adminRepository.save(superAdmin);
        this.logger.log(`Initialized default Super Admin account: ${defaultEmail}`);
      }
    } catch (error) {
      this.logger.warn(`Could not seed default admin yet (database may still be synchronizing): ${error.message}`);
    }
  }

  /**
   * Authenticate admin & generate JWT token
   */
  async login(dto: AdminLoginDto) {
    const admin = await this.adminRepository.findOne({
      where: { email: dto.email.toLowerCase() },
    });

    if (!admin) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!admin.isActive) {
      throw new UnauthorizedException('Admin account has been deactivated');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, admin.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const payload: AdminJwtPayload = {
      sub: admin.id,
      email: admin.email,
      role: admin.role,
      tokenType: TokenType.ADMIN,
    };

    const accessToken = this.jwtService.sign(payload);

    return {
      message: 'Admin login successful',
      accessToken,
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        createdAt: admin.createdAt,
      },
    };
  }

  /**
   * Register a new admin (Public registration)
   */
  async register(dto: CreateAdminDto) {
    const existing = await this.adminRepository.findOne({
      where: { email: dto.email.toLowerCase() },
    });

    if (existing) {
      throw new ConflictException('An admin with this email already exists');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const id = await this.generateUniqueAdminId();

    const newAdmin = this.adminRepository.create({
      id,
      name: dto.name,
      email: dto.email.toLowerCase(),
      password: hashedPassword,
      role: dto.role || AdminRole.ADMIN,
      isActive: true,
    });

    const saved = await this.adminRepository.save(newAdmin);

    return {
      message: 'Admin registered successfully',
      admin: {
        id: saved.id,
        name: saved.name,
        email: saved.email,
        role: saved.role,
        createdAt: saved.createdAt,
      },
    };
  }

  /**
   * Get authenticated admin profile
   */
  async getProfile(adminId: string) {
    const admin = await this.adminRepository.findOne({
      where: { id: adminId },
    });

    if (!admin) {
      throw new NotFoundException('Admin not found');
    }

    const { password, ...result } = admin;
    return result;
  }

  /**
   * Change current admin password
   */
  async changePassword(adminId: string, dto: ChangePasswordDto) {
    const admin = await this.adminRepository.findOne({
      where: { id: adminId },
    });

    if (!admin) {
      throw new NotFoundException('Admin not found');
    }

    const currentPass = dto.currentPassword || dto.oldPassword;
    if (!currentPass) {
      throw new BadRequestException(
        'Please provide currentPassword or oldPassword for verification',
      );
    }

    const isPasswordValid = await bcrypt.compare(
      currentPass,
      admin.password,
    );
    if (!isPasswordValid) {
      throw new BadRequestException('Current/old password does not match');
    }

    admin.password = await bcrypt.hash(dto.newPassword, 10);
    await this.adminRepository.save(admin);

    return { message: 'Password updated successfully' };
  }

  /**
   * Request password reset OTP
   */
  async forgotPassword(dto: ForgotPasswordDto) {
    const admin = await this.adminRepository.findOne({
      where: { email: dto.email.toLowerCase() },
    });

    if (!admin) {
      throw new NotFoundException('Admin with this email address not found');
    }

    await this.enforceAdminOtpRateLimit(`admin:restore:${admin.email}`);

    if (!admin.isActive) {
      throw new BadRequestException('Admin account has been deactivated');
    }

    await this.enforceAdminOtpRateLimit(`admin:forgot:${admin.email}`);

    // Generate 4-digit numeric OTP
    const otp = Math.floor(1000 + Math.random() * 9000).toString();

    // Expire in 10 minutes
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    admin.resetPasswordOtp = otp;
    admin.resetPasswordExpires = expiresAt;
    await this.adminRepository.save(admin);

    // Send email via MailService (wrapped with try/catch to avoid breaking the endpoint)
    let emailSent = false;
    try {
      emailSent = await this.mailService.sendPasswordResetOtp(admin.email, admin.name, otp);
    } catch (mailError) {
      this.logger.warn(`Could not deliver password reset email to ${admin.email}: ${mailError.message}. OTP: ${otp}`);
      emailSent = false;
    }

    return {
      message: emailSent
        ? 'Password reset OTP has been sent to your email address'
        : 'Password reset OTP generated successfully (Email delivery unavailable)',
      emailSent,
      ...(!emailSent
        ? {
            otp,
            note: 'Email delivery failed. Please use the fallback OTP provided here to restore your password.',
          }
        : {}),
    };
  }

  /**
   * Restore / reset password with OTP
   */
  async restorePassword(dto: RestorePasswordDto) {
    const admin = await this.adminRepository.findOne({
      where: { email: dto.email.toLowerCase() },
    });

    if (!admin) {
      throw new NotFoundException('Admin with this email address not found');
    }

    await this.enforceAdminOtpRateLimit(`admin:restore:${admin.email}`);

    if (
      !admin.resetPasswordOtp ||
      admin.resetPasswordOtp !== String(dto.otp).trim()
    ) {
      throw new BadRequestException('Invalid or incorrect OTP provided');
    }

    if (!admin.resetPasswordExpires || new Date() > new Date(admin.resetPasswordExpires)) {
      throw new BadRequestException('OTP has expired. Please request a new OTP');
    }

    // Hash and update password
    admin.password = await bcrypt.hash(dto.newPassword, 10);
    admin.resetPasswordOtp = null;
    admin.resetPasswordExpires = null;
    await this.adminRepository.save(admin);

    return {
      message: 'Password has been restored successfully. You can now log in with your new password.',
    };
  }

  /**
   * Create new administrator (restricted to Super Admin)
   */
  async createAdmin(dto: CreateAdminDto) {
    const existing = await this.adminRepository.findOne({
      where: { email: dto.email.toLowerCase() },
    });

    if (existing) {
      throw new ConflictException('An admin with this email already exists');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const id = await this.generateUniqueAdminId();

    const newAdmin = this.adminRepository.create({
      id,
      name: dto.name,
      email: dto.email.toLowerCase(),
      password: hashedPassword,
      role: dto.role || AdminRole.ADMIN,
      isActive: true,
    });

    const saved = await this.adminRepository.save(newAdmin);
    const { password, ...result } = saved;
    return result;
  }

  /**
   * List all administrators
   */
  async findAllAdmins() {
    const admins = await this.adminRepository.find({
      order: { createdAt: 'DESC' },
    });

    return admins.map(
      ({ password, resetPasswordOtp, resetPasswordExpires, ...rest }) => rest,
    );
  }

  /**
   * Get administrator by ID
   */
  async findById(id: string) {
    const admin = await this.adminRepository.findOne({ where: { id } });
    if (!admin) {
      throw new NotFoundException(`Admin with ID "${id}" not found`);
    }
    const { password, resetPasswordOtp, resetPasswordExpires, ...result } = admin;
    return result;
  }

  /**
   * Update administrator details
   */
  async updateAdmin(id: string, dto: UpdateAdminDto) {
    const admin = await this.adminRepository.findOne({ where: { id } });
    if (!admin) {
      throw new NotFoundException(`Admin with ID "${id}" not found`);
    }

    if (dto.email && dto.email.trim().toLowerCase() !== admin.email) {
      const duplicate = await this.adminRepository.findOne({
        where: { email: dto.email.trim().toLowerCase() },
      });
      if (duplicate && duplicate.id !== id) {
        throw new ConflictException('An administrator with this email already exists');
      }
      admin.email = dto.email.trim().toLowerCase();
    }

    if (dto.name !== undefined) admin.name = dto.name.trim();
    if (dto.role !== undefined) admin.role = dto.role;
    if (dto.isActive !== undefined) admin.isActive = dto.isActive;

    const updated = await this.adminRepository.save(admin);
    const { password, resetPasswordOtp, resetPasswordExpires, ...result } = updated;
    return result;
  }

  /**
   * Delete administrator
   */
  async deleteAdmin(id: string, currentAdminId: string) {
    if (id === currentAdminId) {
      throw new BadRequestException('You cannot delete your own account');
    }

    const admin = await this.adminRepository.findOne({ where: { id } });
    if (!admin) {
      throw new NotFoundException(`Admin with ID "${id}" not found`);
    }

    await this.adminRepository.remove(admin);
    return { message: 'Admin deleted successfully' };
  }
}
