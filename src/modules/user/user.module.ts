import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { User } from './entities/user.entity';
import { UserContactView } from '../user-subscription-plan/entities/user-contact-view.entity';
import { UserSubscription } from '../user-subscription-plan/entities/user-subscription.entity';
import { UserService } from './user.service';
import { UserController } from './user.controller';
import { UserJwtStrategy } from './strategies/user-jwt.strategy';
import { UserJwtAuthGuard } from '../../common/guards/user-jwt-auth.guard';
import { UserOrAdminJwtAuthGuard } from '../../common/guards/user-or-admin-jwt-auth.guard';
import { CloudinaryModule } from '../cloudinary/cloudinary.module';
import { SmsModule } from '../sms/sms.module';

@Module({
  imports: [
    ConfigModule,
    CloudinaryModule,
    SmsModule,
    TypeOrmModule.forFeature([User, UserContactView, UserSubscription]),
    PassportModule.register({ defaultStrategy: 'user-jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('userJwt.secret'),
        signOptions: {
          expiresIn: configService.get<string>('userJwt.expiresIn'),
        },
      }),
    }),
  ],
  controllers: [UserController],
  providers: [
    UserService,
    UserJwtStrategy,
    UserJwtAuthGuard,
    UserOrAdminJwtAuthGuard,
  ],
  exports: [
    UserService,
    UserJwtAuthGuard,
    UserOrAdminJwtAuthGuard,
    JwtModule,
  ],
})
export class UserModule {}
