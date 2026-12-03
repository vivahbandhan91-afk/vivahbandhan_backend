import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { UserInterest } from './entities/user-interest.entity';
import { User } from '../user/entities/user.entity';
import { UserSubscription } from '../user-subscription-plan/entities/user-subscription.entity';
import { UserInterestService } from './user-interest.service';
import { UserInterestController } from './user-interest.controller';
import { UserModule } from '../user/user.module';
import { UserSubscriptionPlanModule } from '../user-subscription-plan/user-subscription-plan.module';

@Module({
  imports: [
    ConfigModule,
    UserModule,
    UserSubscriptionPlanModule,
    TypeOrmModule.forFeature([UserInterest, User, UserSubscription]),
  ],
  controllers: [UserInterestController],
  providers: [UserInterestService],
  exports: [UserInterestService],
})
export class UserInterestModule {}
