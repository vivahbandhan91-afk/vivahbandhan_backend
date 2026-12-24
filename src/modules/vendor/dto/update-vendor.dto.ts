import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  Max,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { VendorBusinessType } from '../../../common/enums/vendor-business-type.enum';

export class UpdateVendorDto {
  @ApiPropertyOptional({
    example: 'Rajesh Sharma',
    description: 'Vendor / Contact person name',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Name cannot be empty' })
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({
    example: 'Royal Palace Banquet & Events',
    description: 'Business name',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Business name cannot be empty' })
  @MaxLength(150)
  businessName?: string;

  @ApiPropertyOptional({
    example: 'Royal Palace Banquet & Events',
    description: 'Business name (snake_case alias)',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Business name cannot be empty' })
  @MaxLength(150)
  business_name?: string;

  @ApiPropertyOptional({
    example: '9876543210',
    description: 'Vendor contact phone number',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Phone number cannot be empty' })
  phone?: string;

  @ApiPropertyOptional({
    example: 'vendor@gmail.com',
    description: 'Vendor email address (optional)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim() === ''
        ? null
        : value.trim().toLowerCase()
      : value,
  )
  @IsEmail({}, { message: 'Invalid email format' })
  email?: string | null;

  @ApiPropertyOptional({
    enum: VendorBusinessType,
    example: VendorBusinessType.HALL,
    description: 'Vendor business type category',
  })
  @IsOptional()
  @IsEnum(VendorBusinessType)
  business_type?: VendorBusinessType;

  @ApiPropertyOptional({
    example: '123 Marine Drive, Nariman Point',
    description: 'Full physical address',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Address cannot be empty' })
  address?: string;

  @ApiPropertyOptional({
    example: 'Mumbai',
    description: 'City',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'City cannot be empty' })
  city?: string;

  @ApiPropertyOptional({
    example: 'Maharashtra',
    description: 'State',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'State cannot be empty' })
  state?: string;

  @ApiPropertyOptional({
    example: 19.076,
    description: 'Business location latitude (-90 to 90)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Latitude must be a number' })
  @Min(-90, { message: 'Latitude must be >= -90' })
  @Max(90, { message: 'Latitude must be <= 90' })
  latitude?: number;

  @ApiPropertyOptional({
    example: 72.8777,
    description: 'Business location longitude (-180 to 180)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Longitude must be a number' })
  @Min(-180, { message: 'Longitude must be >= -180' })
  @Max(180, { message: 'Longitude must be <= 180' })
  longitude?: number;

  @ApiPropertyOptional({
    example: 50000,
    description: 'Original / base price (number)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Price must be a number' })
  @Min(0, { message: 'Price cannot be negative' })
  price?: number;

  @ApiPropertyOptional({
    example: 50000,
    description: 'Original price (alias for price)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Original price must be a number' })
  @Min(0, { message: 'Original price cannot be negative' })
  originalPrice?: number;

  @ApiPropertyOptional({
    example: 45000,
    description: 'Offer / discounted price (auto-calculates discountPercentage if provided)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Offer price must be a number' })
  @Min(0, { message: 'Offer price cannot be negative' })
  offerPrice?: number;

  @ApiPropertyOptional({
    example: 10,
    description: 'Discount percentage (%)',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined) return undefined;
    if (value === null || value === '') return null;
    return Number(value);
  })
  @IsNumber({}, { message: 'Discount percentage must be a number' })
  @Min(0, { message: 'Discount cannot be negative' })
  @Max(100, { message: 'Discount cannot exceed 100%' })
  discountPercentage?: number | null;

  @ApiPropertyOptional({
    example: 10,
    description: 'Discount percentage (snake_case alias)',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined) return undefined;
    if (value === null || value === '') return null;
    return Number(value);
  })
  @IsNumber({}, { message: 'Discount percentage must be a number' })
  discount_percentage?: number | null;

  @ApiPropertyOptional({
    example: 500,
    description: 'Venue Capacity in number of guests (optional if type hall)',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined) return undefined;
    if (value === null || value === '') return null;
    return Number(value);
  })
  @IsNumber({}, { message: 'Venue capacity must be a number' })
  @Min(0)
  venueCapacity?: number | null;

  @ApiPropertyOptional({
    example: 500,
    description: 'Venue Capacity (snake_case alias)',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined) return undefined;
    if (value === null || value === '') return null;
    return Number(value);
  })
  @IsNumber({}, { message: 'Venue capacity must be a number' })
  venue_capacity?: number | null;

  @ApiPropertyOptional({
    example: 'Centralized AC',
    description: 'AC Configuration (e.g. AC, Non-AC, Centralized AC - optional if type hall)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value,
  )
  @IsString()
  acConfiguration?: string | null;

  @ApiPropertyOptional({
    example: 'Centralized AC',
    description: 'AC Configuration (snake_case alias)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value,
  )
  @IsString()
  ac_configuration?: string | null;

  @ApiPropertyOptional({
    example: 'Veg',
    enum: ['Veg', 'Non-Veg', 'Both'],
    description: 'Catering food type for caterer vendors: Veg, Non-Veg, or Both',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const norm = value.trim().toLowerCase().replace(/[\s_-]+/g, '');
    if (norm === '') return null;
    if (norm === 'veg') return 'Veg';
    if (norm === 'nonveg') return 'Non-Veg';
    if (norm === 'both') return 'Both';
    return value.trim();
  })
  @IsString()
  @IsIn(['Veg', 'Non-Veg', 'Both'], {
    message: 'cateringFoodType must be one of: Veg, Non-Veg, Both',
  })
  cateringFoodType?: string;

  @ApiPropertyOptional({
    example: 'Veg',
    enum: ['Veg', 'Non-Veg', 'Both'],
    description: 'Catering food type (snake_case alias)',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const norm = value.trim().toLowerCase().replace(/[\s_-]+/g, '');
    if (norm === '') return null;
    if (norm === 'veg') return 'Veg';
    if (norm === 'nonveg') return 'Non-Veg';
    if (norm === 'both') return 'Both';
    return value.trim();
  })
  @IsString()
  @IsIn(['Veg', 'Non-Veg', 'Both'], {
    message: 'catering_food_type must be one of: Veg, Non-Veg, Both',
  })
  catering_food_type?: string;

  @ApiPropertyOptional({
    example: 'Luxury banquet hall with modern interior and grand stage.',
    description: 'Vendor service description',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value,
  )
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({
    example: ['Valet Parking', 'Bridal Dressing Room', 'Power Backup', 'In-house DJ'],
    description: 'Amenities provided (array of strings or comma-separated string)',
  })
  @IsOptional()
  amenities?: any;

  @ApiPropertyOptional({
    example: ['Valet Parking', 'Bridal Dressing Room', 'Power Backup', 'In-house DJ'],
    description: 'Amenities provided (alias)',
  })
  @IsOptional()
  amenitiesProvided?: any;

  @ApiPropertyOptional({
    example: ['Valet Parking', 'Bridal Dressing Room', 'Power Backup', 'In-house DJ'],
    description: 'Amenities provided (snake_case alias)',
  })
  @IsOptional()
  amenities_provided?: any;

  @ApiPropertyOptional({
    example: ['Custom Lighting', 'Live Food Counters', 'Poolside Lawn'],
    description: 'Special features (array of strings or comma-separated string)',
  })
  @IsOptional()
  specialFeatures?: any;

  @ApiPropertyOptional({
    example: ['Custom Lighting', 'Live Food Counters', 'Poolside Lawn'],
    description: 'Special features (snake_case alias)',
  })
  @IsOptional()
  special_features?: any;

  @ApiPropertyOptional({
    example: 'https://res.cloudinary.com/demo/image/upload/id_doc.jpg',
    description: 'ID Verification Document image URL',
  })
  @IsOptional()
  @IsString()
  idVerificationDocument?: string;

  @ApiPropertyOptional({
    example: 'https://res.cloudinary.com/demo/image/upload/id_doc.jpg',
    description: 'ID Verification Document image URL (snake_case alias)',
  })
  @IsOptional()
  @IsString()
  id_verification_document?: string;

  @ApiPropertyOptional({
    example: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
    description: 'Vendor profile image URL',
  })
  @IsOptional()
  @IsString()
  profileImage?: string;

  @ApiPropertyOptional({
    example: [
      'https://res.cloudinary.com/demo/image/upload/photo1.jpg',
      'https://res.cloudinary.com/demo/image/upload/photo2.jpg',
    ],
    description: 'Array of up to 8 vendor gallery image URLs',
  })
  @IsOptional()
  galleryImages?: any;

  @ApiPropertyOptional({
    type: 'string',
    format: 'binary',
    description: 'Vendor profile/logo image file',
  })
  @IsOptional()
  file?: any;

  @ApiPropertyOptional({
    type: 'string',
    format: 'binary',
    description: 'Vendor ID Verification Document file',
  })
  @IsOptional()
  idDocument?: any;

  @ApiPropertyOptional({
    example: 'approved',
    description: 'Vendor status: pending, approved, blocked, rejected',
  })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({
    example: true,
    description: 'Is vendor active (Admin only)',
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
