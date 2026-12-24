import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { VendorBusinessType } from '../../../common/enums/vendor-business-type.enum';

export class ResetPasswordVendorDto {
  @ApiProperty({
    example: '9876543210',
    description: 'Vendor phone number',
  })
  @IsString()
  @IsNotEmpty({ message: 'Phone number is required' })
  phone: string;

  @ApiProperty({
    example: '1234',
    description: '4-digit reset OTP',
  })
  @IsString()
  @IsNotEmpty({ message: 'OTP is required' })
  otp: string;

  @ApiProperty({
    example: 'NewPassword@123',
    description:
      'New password (min 8 characters, at least 1 uppercase letter, 1 number and 1 special character)',
  })
  @IsString()
  @IsNotEmpty({ message: 'New password is required' })
  @MinLength(8, { message: 'Password must be at least 8 characters long' })
  @Matches(/^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).+$/, {
    message:
      'Password must contain at least 1 uppercase letter, 1 number, and 1 special character',
  })
  newPassword: string;

  @ApiProperty({
    example: 'NewPassword@123',
    description: 'Confirm new password (must match newPassword)',
  })
  @IsString()
  @IsNotEmpty({ message: 'Confirm password is required' })
  confirmPassword: string;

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
