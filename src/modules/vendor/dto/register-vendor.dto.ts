import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { VendorBusinessType } from '../../../common/enums/vendor-business-type.enum';

export class RegisterVendorDto {
  @ApiProperty({
    example: 'Royal Hall & Decor',
    description: 'Vendor business / contact person name',
  })
  @IsString()
  @IsNotEmpty({ message: 'Name is required' })
  @MaxLength(100, { message: 'Name cannot exceed 100 characters' })
  name: string;

  @ApiProperty({
    example: '9876543210',
    description: 'Vendor phone number',
  })
  @IsString()
  @IsNotEmpty({ message: 'Phone number is required' })
  phone: string;

  @ApiProperty({
    enum: VendorBusinessType,
    example: VendorBusinessType.HALL,
    description: 'Vendor business category',
  })
  @IsEnum(VendorBusinessType, {
    message: `business_type must be one of: ${Object.values(VendorBusinessType).join(', ')}`,
  })
  @IsNotEmpty({ message: 'business_type is required' })
  business_type: VendorBusinessType;

  @ApiProperty({
    example: 'Vendor@12345',
    description:
      'Vendor login password (min 8 characters, at least 1 uppercase letter, 1 number and 1 special character)',
  })
  @IsString()
  @IsNotEmpty({ message: 'Password is required' })
  @MinLength(8, { message: 'Password must be at least 8 characters long' })
  @Matches(/^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).+$/, {
    message:
      'Password must contain at least 1 uppercase letter, 1 number, and 1 special character',
  })
  password: string;

  @ApiProperty({
    example: 'vendor@gmail.com',
    description: 'Vendor Gmail address (required, must end with @gmail.com)',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsNotEmpty({ message: 'Email is required' })
  @IsEmail({}, { message: 'Invalid email format' })
  @Matches(/^[a-zA-Z0-9._%+-]+@gmail\.com$/i, {
    message: 'Email must be a valid @gmail.com address',
  })
  email: string;

  @ApiPropertyOptional({
    example: 'Mumbai',
    description: 'City where service is provided',
  })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional({
    example: 'Maharashtra',
    description: 'State where service is provided',
  })
  @IsOptional()
  @IsString()
  state?: string;

  @ApiPropertyOptional({
    example: '123 Marine Drive, Nariman Point',
    description: 'Physical address of business/office',
  })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({
    example: 'Premium wedding banquet hall with 500+ seating capacity.',
    description: 'Short description of services offered',
  })
  @IsOptional()
  @IsString()
  description?: string;
}
