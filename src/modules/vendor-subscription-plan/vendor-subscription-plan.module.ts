import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VendorSubscriptionPlan } from './entities/vendor-subscription-plan.entity';
import { VendorSubscription } from './entities/vendor-subscription.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { VendorSubscriptionPlanService } from './vendor-subscription-plan.service';
import { VendorSubscriptionPlanController } from './vendor-subscription-plan.controller';
import { CashfreeService } from './services/cashfree.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      VendorSubscriptionPlan,
      VendorSubscription,
      Vendor,
    ]),
  ],
  controllers: [VendorSubscriptionPlanController],
  providers: [VendorSubscriptionPlanService, CashfreeService],
  exports: [VendorSubscriptionPlanService, CashfreeService],
})
export class VendorSubscriptionPlanModule {}

