import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoanEnquiry } from './entities/loan-enquiry.entity';
import { User } from '../user/entities/user.entity';
import { LoanEnquiryService } from './loan-enquiry.service';
import { LoanEnquiryController } from './loan-enquiry.controller';

@Module({
  imports: [TypeOrmModule.forFeature([LoanEnquiry, User])],
  controllers: [LoanEnquiryController],
  providers: [LoanEnquiryService],
  exports: [LoanEnquiryService],
})
export class LoanEnquiryModule {}
