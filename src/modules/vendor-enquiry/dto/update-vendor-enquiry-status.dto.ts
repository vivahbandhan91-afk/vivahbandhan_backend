import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { VendorEnquiryStatus } from '../entities/vendor-enquiry.entity';

export class UpdateVendorEnquiryStatusDto {
  @ApiPropertyOptional({
    enum: VendorEnquiryStatus,
    example: VendorEnquiryStatus.CONTACTED,
    description: 'Updated lifecycle status of the customer enquiry',
  })
  @IsEnum(VendorEnquiryStatus, {
    message: `status must be one of: ${Object.values(VendorEnquiryStatus).join(', ')}`,
  })
  @IsOptional()
  status?: VendorEnquiryStatus;

  @ApiPropertyOptional({
    example: 'Spoke with customer, meeting scheduled on Saturday.',
    description: 'Internal notes or follow-up details added by vendor',
  })
  @IsOptional()
  @IsString()
  vendorNotes?: string;
}
