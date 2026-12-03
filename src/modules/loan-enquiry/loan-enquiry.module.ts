import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoanEnquiry } from './entities/loan-enquiry.entity';
import { LoanEnquiryService } from './loan-enquiry.service';
import { LoanEnquiryController } from './loan-enquiry.controller';

@Module({
  imports: [TypeOrmModule.forFeature([LoanEnquiry])],
  controllers: [LoanEnquiryController],
  providers: [LoanEnquiryService],
  exports: [LoanEnquiryService],
})
export class LoanEnquiryModule {}
