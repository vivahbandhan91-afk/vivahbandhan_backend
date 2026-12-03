import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { VendorEnquiryStatus } from '../entities/vendor-enquiry.entity';

export class QueryVendorEnquiryDto {
  @ApiPropertyOptional({ example: 1, default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number = 1;

  @ApiPropertyOptional({ example: 20, default: 20 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  limit?: number = 20;

  @ApiPropertyOptional({
    enum: VendorEnquiryStatus,
    description: 'Filter enquiries by lifecycle status',
  })
  @IsEnum(VendorEnquiryStatus)
  @IsOptional()
  status?: VendorEnquiryStatus;

  @ApiPropertyOptional({
    example: 'Rahul',
    description: 'Search by customer name, mobile number, or message',
  })
  @IsString()
  @IsOptional()
  search?: string;
}

export class AdminQueryVendorEnquiryDto extends QueryVendorEnquiryDto {
  @ApiPropertyOptional({
    example: 'VBVEN123456',
    description: 'Filter enquiries for a specific vendor ID',
  })
  @IsString()
  @IsOptional()
  vendorId?: string;
}
