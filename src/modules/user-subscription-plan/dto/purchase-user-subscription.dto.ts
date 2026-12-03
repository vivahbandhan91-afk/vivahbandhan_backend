import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class PurchaseUserSubscriptionDto {
  @ApiProperty({
    example: 1,
    description: 'ID of the UserSubscriptionPlan to purchase',
  })
  @Type(() => Number)
  @IsInt({ message: 'planId must be an integer' })
  @Min(1, { message: 'planId must be valid' })
  @IsNotEmpty({ message: 'planId is required' })
  planId: number;

  @ApiPropertyOptional({
    example: 'https://vivahbandhan.com/payment-status?order_id={order_id}',
    description: 'Custom client return URL for Cashfree checkout redirect',
  })
  @IsOptional()
  @IsString()
  returnUrl?: string;
}
