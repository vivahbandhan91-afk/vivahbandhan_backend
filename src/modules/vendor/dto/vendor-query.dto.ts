import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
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

  @ApiPropertyOptional({
    example: 19.076,
    description: 'User latitude for nearest vendor sorting (-90 to 90)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat?: number;

  @ApiPropertyOptional({
    example: 72.8777,
    description: 'User longitude for nearest vendor sorting (-180 to 180)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng?: number;

  @ApiPropertyOptional({
    example: 25,
    description: 'Optional max distance radius in km when lat & lng are provided',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  radiusKm?: number;

  @ApiPropertyOptional({
    example: 'Veg',
    enum: ['Veg', 'Non-Veg', 'Both'],
    description: 'Filter caterer vendors by food type (Veg, Non-Veg, Both)',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const norm = value.trim().toLowerCase().replace(/[\s_-]+/g, '');
    if (norm === 'veg') return 'Veg';
    if (norm === 'nonveg') return 'Non-Veg';
    if (norm === 'both') return 'Both';
    return value.trim();
  })
  @IsIn(['Veg', 'Non-Veg', 'Both'], {
    message: 'cateringFoodType must be one of: Veg, Non-Veg, Both',
  })
  cateringFoodType?: string;
}
