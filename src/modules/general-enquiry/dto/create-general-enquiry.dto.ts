import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsString, Length, MaxLength } from 'class-validator';

export class CreateGeneralEnquiryDto {
  @ApiProperty({
    example: 'Amit Sharma',
    description: 'Full name of the person submitting the enquiry',
  })
  @IsString()
  @IsNotEmpty({ message: 'Name is required' })
  @Length(2, 100, { message: 'Name must be between 2 and 100 characters' })
  name: string;

  @ApiPropertyOptional({
    example: 'User',
    description: 'Role of the person submitting the enquiry (e.g. User, Vendor, Visitor)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50, { message: 'Role must be at most 50 characters' })
  role?: string;

  @ApiProperty({
    example: '+91 9876543210',
    description: 'Phone / mobile contact number',
  })
  @IsString()
  @IsNotEmpty({ message: 'Phone number is required' })
  @Length(6, 20, { message: 'Phone number must be between 6 and 20 characters' })
  phone: string;

  @ApiPropertyOptional({
    example: 'amit.sharma@example.com',
    description: 'Email address of the person',
  })
  @IsOptional()
  @IsEmail({}, { message: 'Please provide a valid email address' })
  email?: string;

  @ApiProperty({
    example: 'I want to know more about the matchmaking plans and pricing details.',
    description: 'Message / inquiry text',
  })
  @IsString()
  @IsOptional()
  message?: string;

  @ApiPropertyOptional({
    example: 'I want to know more about the matchmaking plans and pricing details.',
    description: 'Message alias',
  })
  @IsString()
  @IsOptional()
  massage?: string;
}

