import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GeneralEnquiry } from './entities/general-enquiry.entity';
import { GeneralEnquiryService } from './general-enquiry.service';
import { GeneralEnquiryController } from './general-enquiry.controller';

@Module({
  imports: [TypeOrmModule.forFeature([GeneralEnquiry])],
  controllers: [GeneralEnquiryController],
  providers: [GeneralEnquiryService],
  exports: [GeneralEnquiryService],
})
export class GeneralEnquiryModule {}
