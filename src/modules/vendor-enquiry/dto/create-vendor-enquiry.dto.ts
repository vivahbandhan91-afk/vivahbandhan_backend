import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, Length } from 'class-validator';

export class CreateVendorEnquiryDto {
  @ApiProperty({
    example: 'VBVEN123456',
    description: 'Target Vendor ID receiving the enquiry',
  })
  @IsString()
  @IsNotEmpty({ message: 'vendorId is required' })
  vendorId: string;

  @ApiProperty({
    example: '25-11-2026',
    description: 'Date for purchase / event (e.g. DD-MM-YYYY or YYYY-MM-DD)',
  })
  @IsString()
  @IsNotEmpty({ message: 'eventDate is required' })
  eventDate: string;

  @ApiPropertyOptional({
    example: 'Rahul Sharma',
    description: 'Full name of the customer inquiring (defaults to logged-in user name if omitted)',
  })
  @IsOptional()
  @IsString()
  fullName?: string;

  @ApiPropertyOptional({
    example: '+91 9876543210',
    description: 'Mobile phone number of the customer (defaults to logged-in user phone if omitted)',
  })
  @IsOptional()
  @IsString()
  mobileNumber?: string;

  @ApiPropertyOptional({
    example: 'Looking for wedding banquet hall and catering for 500 guests.',
    description: 'Event details or special requirements message',
  })
  @IsOptional()
  @IsString()
  message?: string;

  @ApiPropertyOptional({
    example: 'rahul.sharma@example.com',
    description: 'Optional email address of the customer (defaults to logged-in user email if omitted)',
  })
  @IsOptional()
  @IsString()
  email?: string;
}

