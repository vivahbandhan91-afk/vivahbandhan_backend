import { IsNotEmpty, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ChangeVendorPasswordDto {
  @ApiPropertyOptional({
    example: 'Vendor@12345',
    description: 'Current password for verification (or use oldPassword)',
  })
  @IsOptional()
  @IsString()
  currentPassword?: string;

  @ApiPropertyOptional({
    example: 'Vendor@12345',
    description: 'Old password for verification (alias for currentPassword)',
  })
  @IsOptional()
  @IsString()
  oldPassword?: string;

  @ApiProperty({
    example: 'NewVendor@12345',
    description:
      'New password (min 8 characters, at least 1 uppercase letter, 1 number and 1 special character)',
  })
  @IsString()
  @IsNotEmpty({ message: 'New password is required' })
  @MinLength(8, { message: 'New password must be at least 8 characters long' })
  @Matches(/^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).+$/, {
    message:
      'Password must contain at least 1 uppercase letter, 1 number, and 1 special character',
  })
  newPassword: string;

  @ApiPropertyOptional({
    example: 'NewVendor@12345',
    description: 'Confirm new password (optional; if provided must match newPassword)',
  })
  @IsOptional()
  @IsString()
  confirmPassword?: string;
}
