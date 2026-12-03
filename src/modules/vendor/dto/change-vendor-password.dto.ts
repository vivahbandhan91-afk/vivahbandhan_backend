import { IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ChangeVendorPasswordDto {
  @ApiPropertyOptional({
    example: 'Vendor@12345',
    description: 'Current existing password',
  })
  @IsOptional()
  @IsString()
  currentPassword?: string;

  @ApiPropertyOptional({
    example: 'Vendor@12345',
    description: 'Alias for current existing password',
  })
  @IsOptional()
  @IsString()
  oldPassword?: string;

  @ApiProperty({
    example: 'NewVendor@12345',
    description: 'New password (min 8 characters)',
  })
  @IsString()
  @IsNotEmpty({ message: 'New password is required' })
  @MinLength(8, { message: 'New password must be at least 8 characters long' })
  newPassword: string;
}
