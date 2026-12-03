import {
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { VendorBusinessType } from '../../../common/enums/vendor-business-type.enum';
import { VendorStatus } from '../../../common/enums/vendor-status.enum';

export class VendorQueryDto {
  @ApiPropertyOptional({ example: 1, description: 'Page number' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ example: 10, description: 'Items per page' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  limit?: number;

  @ApiPropertyOptional({
    example: 'Royal',
    description: 'Search by name, phone, city, or business type',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    enum: VendorBusinessType,
    example: VendorBusinessType.HALL,
    description: 'Filter by business type',
  })
  @IsOptional()
  @IsEnum(VendorBusinessType)
  business_type?: VendorBusinessType;

  @ApiPropertyOptional({
    enum: VendorBusinessType,
    example: VendorBusinessType.HALL,
    description: 'Alias for business_type',
  })
  @IsOptional()
  @IsEnum(VendorBusinessType)
  businessType?: VendorBusinessType;

  @ApiPropertyOptional({ example: 'Mumbai', description: 'Filter by city' })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional({ example: 'Maharashtra', description: 'Filter by state' })
  @IsOptional()
  @IsString()
  state?: string;

  @ApiPropertyOptional({
    enum: VendorStatus,
    example: VendorStatus.APPROVED,
    description: 'Filter by status (pending, approved, blocked, rejected)',
  })
  @IsOptional()
  @IsEnum(VendorStatus)
  status?: VendorStatus;
}
