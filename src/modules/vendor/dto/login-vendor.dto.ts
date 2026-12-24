import { IsEmail, IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { VendorBusinessType } from '../../../common/enums/vendor-business-type.enum';

export class LoginVendorDto {
  @ApiPropertyOptional({
    example: '9876543210',
    description: 'Vendor registered phone number (provide phone, email, or identifier)',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  phone?: string;

  @ApiPropertyOptional({
    example: 'vendor@gmail.com',
    description: 'Vendor registered email address (provide phone, email, or identifier)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim() === ''
        ? undefined
        : value.trim().toLowerCase()
      : value,
  )
  @IsEmail({}, { message: 'Invalid email format' })
  email?: string;

  @ApiPropertyOptional({
    example: 'vendor@gmail.com',
    description: 'Vendor registered phone number or email address',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  identifier?: string;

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
    description: 'Business type (optional if unique phone/email)',
  })
  @IsOptional()
  @IsEnum(VendorBusinessType, {
    message: `business_type must be one of: ${Object.values(VendorBusinessType).join(', ')}`,
  })
  business_type?: VendorBusinessType;
}
