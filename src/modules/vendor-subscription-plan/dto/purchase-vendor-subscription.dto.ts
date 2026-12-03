import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class PurchaseVendorSubscriptionDto {
  @ApiProperty({
    example: 2,
    description: 'ID of the VendorSubscriptionPlan to purchase (e.g. 2 for Prime Plan @ ₹499/mo, 1 for Basic Free Plan)',
  })
  @Type(() => Number)
  @IsInt({ message: 'planId must be an integer' })
  @Min(1, { message: 'planId must be valid' })
  @IsNotEmpty({ message: 'planId is required' })
  planId: number;

  @ApiPropertyOptional({
    example: 'https://vivahbandhan.com/vendor/payment-status?order_id={order_id}',
    description: 'Custom client return URL for Cashfree checkout redirect',
  })
  @IsOptional()
  @IsString()
  returnUrl?: string;
}
