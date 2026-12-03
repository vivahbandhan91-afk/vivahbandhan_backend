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

export class CreateUserSubscriptionPlanDto {
  @ApiProperty({
    example: 'Gold User Plan',
    description: 'Unique plan name (max 100 characters)',
  })
  @IsString()
  @IsNotEmpty({ message: 'Plan name is required' })
  @MaxLength(100, { message: 'Plan name cannot exceed 100 characters' })
  name: string;

  @ApiProperty({
    example: 999,
    description: 'Price of the subscription plan in INR',
  })
  @Type(() => Number)
  @IsNumber({}, { message: 'Price must be a number' })
  @Min(0, { message: 'Price cannot be negative' })
  price: number;

  @ApiPropertyOptional({
    example: 2999,
    description: 'Original / Strike-through price of the plan in INR',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Original price must be a number' })
  @Min(0, { message: 'Original price cannot be negative' })
  originalPrice?: number;

  @ApiProperty({
    example: 30,
    description: 'Duration of the plan (in days)',
  })
  @Type(() => Number)
  @IsNumber({}, { message: 'Duration must be a number' })
  @Min(1, { message: 'Duration must be at least 1' })
  duration: number;

  @ApiPropertyOptional({
    example: [
      '75 Verified Contact Numbers',
      'Open Direct Chat Access',
      'Selfie Verified Profile Badge',
      '500 Interests per 3 Months',
    ],
    type: [String],
    description: 'List of features included in this plan (for display)',
  })
  @IsOptional()
  @IsArray({ message: 'Features must be an array of strings' })
  @IsString({ each: true, message: 'Each feature must be a string' })
  features?: string[];

  @ApiPropertyOptional({
    description:
      'Static structured feature configuration key-values according to plan specifications',
    example: {
      nameDisplay: 'Full Name',
      dobDisplay: 'dd-mm-yyyy',
      profilePicVerification: 'Selfie verified',
      searchAndFilterVisibility: true,
      advancedFilters: false,
      contactViewLimit: 75,
      interestsTotal: 500,
      dailyInterestLimit: 25,
      spotlight: 'Enhanced',
      planValidity: '3 months',
      profilePicsAllowed: 3,
      whoViewedProfileCount: 50,
      interestReceivedRule: 'count + view that contact',
      otherProfileDetailsShow: true,
      astrologyMatchmaking: true,
      matchmakingCompatibility: 'Yes (score with 1:1 mapping)',
      printBioProfile: true,
      blockAndReportProfile: true,
      myBioDescription: true,
      assistedMarriage: 'Available',
      latestBioTemplates: 5,
      chatsAccess: true,
    },
  })
  @IsOptional()
  featureConfig?: Record<string, any>;
}
