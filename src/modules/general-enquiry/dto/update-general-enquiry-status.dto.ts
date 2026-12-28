import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { GeneralEnquiryStatus } from '../entities/general-enquiry.entity';

export class UpdateGeneralEnquiryStatusDto {
  @ApiProperty({
    enum: GeneralEnquiryStatus,
    example: GeneralEnquiryStatus.CONTACTED,
    description: 'Updated status of the general enquiry (new or contacted)',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEnum(GeneralEnquiryStatus, {
    message: `Status must be one of: ${Object.values(GeneralEnquiryStatus).join(', ')}`,
  })
  @IsNotEmpty({ message: 'Status is required' })
  status: GeneralEnquiryStatus;

  @ApiPropertyOptional({
    example: 'Spoke with customer, shared matchmaking pricing details via WhatsApp.',
    description: 'Admin internal notes or action taken',
  })
  @IsOptional()
  @IsString()
  adminNotes?: string;
}
