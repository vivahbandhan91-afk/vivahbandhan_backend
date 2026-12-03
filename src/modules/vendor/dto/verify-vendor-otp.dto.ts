import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { VendorBusinessType } from '../../../common/enums/vendor-business-type.enum';

export class VerifyVendorOtpDto {
  @ApiProperty({
    example: '9876543210',
    description: 'Vendor registered phone number',
  })
  @IsString()
  @IsNotEmpty({ message: 'Phone number is required' })
  phone: string;

  @ApiProperty({
    example: '1234',
    description: '4-digit OTP received on phone',
  })
  @IsString()
  @IsNotEmpty({ message: 'OTP is required' })
  otp: string;

  @ApiPropertyOptional({
    enum: VendorBusinessType,
    example: VendorBusinessType.HALL,
    description: 'Business type (optional)',
  })
  @IsOptional()
  @IsEnum(VendorBusinessType, {
    message: `business_type must be one of: ${Object.values(VendorBusinessType).join(', ')}`,
  })
  business_type?: VendorBusinessType;
}
