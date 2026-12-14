import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Vendor } from './entities/vendor.entity';
import { VendorRating } from './entities/vendor-rating.entity';
import { User } from '../user/entities/user.entity';
import { VendorSubscription } from '../vendor-subscription-plan/entities/vendor-subscription.entity';
import { VendorService } from './vendor.service';
import { VendorController } from './vendor.controller';
import { VendorJwtStrategy } from './strategies/vendor-jwt.strategy';
import { VendorJwtAuthGuard } from '../../common/guards/vendor-jwt-auth.guard';
import { VendorOrAdminJwtAuthGuard } from '../../common/guards/vendor-or-admin-jwt-auth.guard';
import { CloudinaryModule } from '../cloudinary/cloudinary.module';
import { UserModule } from '../user/user.module';
import { SmsModule } from '../sms/sms.module';

@Module({
  imports: [
    ConfigModule,
    CloudinaryModule,
    UserModule,
    SmsModule,
    TypeOrmModule.forFeature([Vendor, VendorRating, User, VendorSubscription]),
    PassportModule.register({ defaultStrategy: 'vendor-jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('vendorJwt.secret'),
        signOptions: {
          expiresIn: configService.get<string>('vendorJwt.expiresIn'),
        },
      }),
    }),
  ],
  controllers: [VendorController],
  providers: [
    VendorService,
    VendorJwtStrategy,
    VendorJwtAuthGuard,
    VendorOrAdminJwtAuthGuard,
  ],
  exports: [
    VendorService,
    VendorJwtAuthGuard,
    VendorOrAdminJwtAuthGuard,
    VendorJwtStrategy,
    JwtModule,
    PassportModule,
  ],
})
export class VendorModule {}
