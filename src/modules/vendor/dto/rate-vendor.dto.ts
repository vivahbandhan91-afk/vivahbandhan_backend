import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class RateVendorDto {
  @ApiPropertyOptional({
    example: 'VBVEN123456',
    description: 'Unique Vendor ID (Optional if provided in route parameter)',
  })
  @IsOptional()
  @IsString()
  vendorId?: string;

  @ApiProperty({
    example: 4.5,
    description: 'Rating given by user (between 1.0 and 5.0)',
    minimum: 1,
    maximum: 5,
  })
  @IsNotEmpty({ message: 'Rating is required' })
  @Type(() => Number)
  @IsNumber({}, { message: 'Rating must be a valid number' })
  @Min(1, { message: 'Rating must be at least 1.0' })
  @Max(5, { message: 'Rating cannot exceed 5.0' })
  rating: number;

  @ApiPropertyOptional({
    example: 'Exceptional decoration and prompt service for our wedding!',
    description: 'Optional review / feedback comment for the vendor',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'Review cannot exceed 1000 characters' })
  review?: string;
}
