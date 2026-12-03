import {
  IsArray,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class CreateVendorSubscriptionPlanDto {
  @ApiProperty({
    example: 'Gold Vendor Plan',
    description: 'Unique plan name (max 100 characters)',
  })
  @IsString()
  @IsNotEmpty({ message: 'Plan name is required' })
  @MaxLength(100, { message: 'Plan name cannot exceed 100 characters' })
  name: string;

  @ApiProperty({
    example: 499,
    description: 'Selling / discounted price of the subscription plan',
  })
  @Type(() => Number)
  @IsNumber({}, { message: 'Price must be a number' })
  @Min(0, { message: 'Price cannot be negative' })
  price: number;

  @ApiPropertyOptional({
    example: 1599,
    description: 'Original / strikethrough price of the subscription plan',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Original price must be a number' })
  @Min(0, { message: 'Original price cannot be negative' })
  originalPrice?: number;


  @ApiProperty({
    example: 6,
    description: 'Duration of the plan (e.g. in months or days)',
  })
  @Type(() => Number)
  @IsNumber({}, { message: 'Duration must be a number' })
  @Min(1, { message: 'Duration must be at least 1' })
  duration: number;

  @ApiPropertyOptional({
    example: ['Verified Badge', 'Unlimited Leads', 'Top Search Listing'],
    type: [String],
    description: 'List of features included in this plan',
  })
  @IsOptional()
  @IsArray({ message: 'Features must be an array of strings' })
  @IsString({ each: true, message: 'Each feature must be a string' })
  features?: string[];
}
