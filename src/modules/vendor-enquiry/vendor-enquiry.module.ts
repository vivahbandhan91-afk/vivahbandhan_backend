import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VendorEnquiry } from './entities/vendor-enquiry.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { User } from '../user/entities/user.entity';
import { VendorSubscriptionPlanModule } from '../vendor-subscription-plan/vendor-subscription-plan.module';
import { VendorEnquiryService } from './vendor-enquiry.service';
import { VendorEnquiryController } from './vendor-enquiry.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([VendorEnquiry, Vendor, User]),
    VendorSubscriptionPlanModule,
  ],
  controllers: [VendorEnquiryController],
  providers: [VendorEnquiryService],
  exports: [VendorEnquiryService],
})
export class VendorEnquiryModule {}

