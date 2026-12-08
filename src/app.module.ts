import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import configuration from './config/configuration';
import { DatabaseModule } from './database/database.module';
import { AdminModule } from './modules/admin/admin.module';
import { MailModule } from './modules/mail/mail.module';
import { SmsModule } from './modules/sms/sms.module';
import { NotificationModule } from './modules/notification/notification.module';
import { UserModule } from './modules/user/user.module';
import { VendorModule } from './modules/vendor/vendor.module';
import { VendorSubscriptionPlanModule } from './modules/vendor-subscription-plan/vendor-subscription-plan.module';
import { UserSubscriptionPlanModule } from './modules/user-subscription-plan/user-subscription-plan.module';
import { UserInterestModule } from './modules/user-interest/user-interest.module';
import { LoanEnquiryModule } from './modules/loan-enquiry/loan-enquiry.module';
import { VenueBookingScheduleModule } from './modules/venue-booking-schedule/venue-booking-schedule.module';
import { ChatModule } from './modules/chat/chat.module';
import { VendorEnquiryModule } from './modules/vendor-enquiry/vendor-enquiry.module';
import { GeneralEnquiryModule } from './modules/general-enquiry/general-enquiry.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    DatabaseModule,
    MailModule,
    SmsModule,
    NotificationModule,
    AdminModule,
    UserModule,
    UserInterestModule,
    ChatModule,
    VendorModule,
    VendorSubscriptionPlanModule,
    UserSubscriptionPlanModule,
    LoanEnquiryModule,
    VenueBookingScheduleModule,
    VendorEnquiryModule,
    GeneralEnquiryModule,
  ],
})
export class AppModule {}

