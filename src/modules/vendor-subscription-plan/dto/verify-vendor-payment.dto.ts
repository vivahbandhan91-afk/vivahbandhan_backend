import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class VerifyVendorPaymentDto {
  @ApiProperty({
    example: 'VB_VEN_SUB_1728389000000_VBVEN123456',
    description: 'Cashfree order_id generated during vendor subscription purchase',
  })
  @IsString()
  @IsNotEmpty({ message: 'orderId is required' })
  orderId: string;
}
