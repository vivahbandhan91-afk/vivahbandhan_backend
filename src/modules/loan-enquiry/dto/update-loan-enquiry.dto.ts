import { PartialType } from '@nestjs/swagger';
import { CreateLoanEnquiryDto } from './create-loan-enquiry.dto';

export class UpdateLoanEnquiryDto extends PartialType(CreateLoanEnquiryDto) {}
