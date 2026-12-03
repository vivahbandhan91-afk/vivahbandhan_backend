import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VenueBookingSchedule } from './entities/venue-booking-schedule.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { VenueBookingScheduleService } from './venue-booking-schedule.service';
import { VenueBookingScheduleController } from './venue-booking-schedule.controller';
import { VendorModule } from '../vendor/vendor.module';
import { AdminModule } from '../admin/admin.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([VenueBookingSchedule, Vendor]),
    VendorModule,
    AdminModule,
  ],
  controllers: [VenueBookingScheduleController],
  providers: [VenueBookingScheduleService],
  exports: [VenueBookingScheduleService],
})
export class VenueBookingScheduleModule {}
