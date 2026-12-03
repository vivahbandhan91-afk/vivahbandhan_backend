import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class VerifyPaymentDto {
  @ApiProperty({
    example: 'VB_SUB_1726567890123_VB123456',
    description: 'Cashfree order_id generated during purchase',
  })
  @IsString()
  @IsNotEmpty({ message: 'orderId is required' })
  orderId: string;
}
