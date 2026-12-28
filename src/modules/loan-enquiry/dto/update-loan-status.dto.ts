import { IsEnum, IsNotEmpty } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { LoanStatus } from '../entities/loan-enquiry.entity';

export class UpdateLoanStatusDto {
  @ApiProperty({
    example: LoanStatus.ASSIGNED,
    enum: LoanStatus,
    description: 'Updated loan enquiry status',
  })
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const norm = value.trim().toLowerCase();
    if (norm === 'new') return LoanStatus.NEW;
    if (norm === 'assigned') return LoanStatus.ASSIGNED;
    if (norm === 'completed') return LoanStatus.COMPLETED;
    return value.trim();
  })
  @IsNotEmpty({ message: 'Status is required' })
  @IsEnum(LoanStatus, {
    message: 'Status must be New, Assigned, or Completed',
  })
  status: LoanStatus;
}
