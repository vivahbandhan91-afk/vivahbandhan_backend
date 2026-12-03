import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { VendorBusinessType } from '../../../common/enums/vendor-business-type.enum';

export class LoginVendorDto {
  @ApiProperty({
    example: '9876543210',
    description: 'Vendor registered phone number',
  })
  @IsString()
  @IsNotEmpty({ message: 'Phone number is required' })
  phone: string;

  @ApiProperty({
    example: 'Vendor@12345',
    description: 'Vendor password',
  })
  @IsString()
  @IsNotEmpty({ message: 'Password is required' })
  password: string;

  @ApiPropertyOptional({
    enum: VendorBusinessType,
    example: VendorBusinessType.HALL,
    description: 'Business type (optional if unique phone)',
  })
  @IsOptional()
  @IsEnum(VendorBusinessType, {
    message: `business_type must be one of: ${Object.values(VendorBusinessType).join(', ')}`,
  })
  business_type?: VendorBusinessType;
}
