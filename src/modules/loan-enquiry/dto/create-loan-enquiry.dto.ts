import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  IsEmail,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  LoanGender,
  LoanEmploymentType,
  LoanStatus,
} from '../entities/loan-enquiry.entity';

export class CreateLoanEnquiryDto {
  @ApiProperty({
    example: 'Rajesh Kumar Sharma',
    description: 'Full name of applicant (max 50 chars)',
  })
  @IsString()
  @IsNotEmpty({ message: 'Full name is required' })
  @MaxLength(50, { message: 'Full name cannot exceed 50 characters' })
  fullName: string;

  @ApiPropertyOptional({
    example: LoanGender.MALE,
    enum: LoanGender,
    description: 'Gender of applicant',
  })
  @IsOptional()
  @IsEnum(LoanGender, { message: 'Gender must be Male, Female, or Other' })
  gender?: LoanGender;

  @ApiProperty({
    example: '9876543210',
    description: '10-digit Indian phone number starting with 6-9',
  })
  @IsString()
  @IsNotEmpty({ message: 'Phone is required' })
  @Matches(/^[6-9]\d{9}$/, {
    message: 'Phone number must be a valid 10-digit Indian number starting with 6-9',
  })
  phone: string;

  @ApiPropertyOptional({
    example: 'rajesh.sharma@example.com',
    description: 'Email address of applicant',
  })
  @IsOptional()
  @IsEmail({}, { message: 'Invalid email address format' })
  email?: string;

  @ApiProperty({
    example: 'Flat 402, Sunshine Heights, MG Road',
    description: 'Full residential address',
  })
  @IsString()
  @IsNotEmpty({ message: 'Residential address is required' })
  residentialAddress: string;

  @ApiProperty({
    example: 'Mumbai',
    description: 'City name',
  })
  @IsString()
  @IsNotEmpty({ message: 'City is required' })
  city: string;

  @ApiProperty({
    example: 'Maharashtra',
    description: 'State name',
  })
  @IsString()
  @IsNotEmpty({ message: 'State is required' })
  state: string;

  @ApiProperty({
    example: '400001',
    description: '6-digit postal pincode',
  })
  @IsString()
  @IsNotEmpty({ message: 'Pincode is required' })
  @Matches(/^\d{6}$/, { message: 'Pincode must be exactly 6 digits' })
  pincode: string;

  @ApiProperty({
    example: LoanEmploymentType.SALARIED,
    enum: LoanEmploymentType,
    description: 'Employment type',
  })
  @IsEnum(LoanEmploymentType, {
    message:
      'Employment type must be Salaried, Self Employed, Business, Professional, or Other',
  })
  employmentType: LoanEmploymentType;

  @ApiProperty({
    example: 'State Bank of India',
    description: 'Selected bank for loan processing',
  })
  @IsString()
  @IsNotEmpty({ message: 'Selected bank is required' })
  selectedBank: string;

  @ApiPropertyOptional({
    example: 'Marriage ceremony and event expenses',
    description: 'Reason for loan (max 500 chars)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Reason for loan cannot exceed 500 characters' })
  reasonForLoan?: string;

  @ApiProperty({
    example: '123456789012',
    description: '12-digit Aadhaar number',
  })
  @IsString()
  @IsNotEmpty({ message: 'Aadhaar number is required' })
  @Matches(/^\d{12}$/, { message: 'Aadhaar number must be exactly 12 digits' })
  aadhaarNumber: string;

  @ApiPropertyOptional({
    example: LoanStatus.NEW,
    enum: LoanStatus,
    description: 'Application status (defaults to New)',
  })
  @IsOptional()
  @IsEnum(LoanStatus, {
    message: 'Status must be New, Assigned, or Completed',
  })
  status?: LoanStatus;
}
