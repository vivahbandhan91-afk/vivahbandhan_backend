import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { UserSubscriptionPlan } from './entities/user-subscription-plan.entity';
import { UserSubscription } from './entities/user-subscription.entity';
import { UserContactView } from './entities/user-contact-view.entity';
import { User } from '../user/entities/user.entity';
import { UserSubscriptionPlanService } from './user-subscription-plan.service';
import { UserSubscriptionPlanController } from './user-subscription-plan.controller';
import { CashfreeService } from './services/cashfree.service';
import { UserModule } from '../user/user.module';

@Module({
  imports: [
    ConfigModule,
    UserModule,
    TypeOrmModule.forFeature([
      UserSubscriptionPlan,
      UserSubscription,
      UserContactView,
      User,
    ]),
  ],
  controllers: [UserSubscriptionPlanController],
  providers: [UserSubscriptionPlanService, CashfreeService],
  exports: [UserSubscriptionPlanService, CashfreeService],
})
export class UserSubscriptionPlanModule {}
