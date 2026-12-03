import { IsEnum, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { LoanStatus } from '../entities/loan-enquiry.entity';

export class UpdateLoanStatusDto {
  @ApiProperty({
    example: LoanStatus.ASSIGNED,
    enum: LoanStatus,
    description: 'Updated loan enquiry status',
  })
  @IsNotEmpty({ message: 'Status is required' })
  @IsEnum(LoanStatus, {
    message: 'Status must be New, Assigned, or Completed',
  })
  status: LoanStatus;
}
