import {
  IsEmail,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  Max,
  MaxLength,
  Matches,
  IsArray,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { UserGender } from '../../../common/enums/user-gender.enum';
import { MaritalStatus } from '../../../common/enums/marital-status.enum';

export class UpdateUserDto {
  @ApiPropertyOptional({
    example: 'Rahul',
    description: 'First name of user (alphabetical characters and spaces only)',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
  })
  @IsString()
  @Matches(/^[A-Za-z ]+$/, {
    message: 'First name must contain only alphabetical characters and spaces',
  })
  first_name?: string;

  @ApiPropertyOptional({
    example: 'Sharma',
    description: 'Last name of user (alphabetical characters and spaces only)',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
  })
  @IsString()
  @Matches(/^[A-Za-z ]+$/, {
    message: 'Last name must contain only alphabetical characters and spaces',
  })
  last_name?: string;

  @ApiPropertyOptional({ example: '1998-05-15' })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim() === '' ? undefined : value,
  )
  dateOfBirth?: string;

  @ApiPropertyOptional({ example: 'rahul.new@example.com' })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim().toLowerCase();
    return trimmed === '' ? undefined : trimmed;
  })
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ enum: UserGender })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim().toLowerCase();
    return trimmed === '' ? undefined : trimmed;
  })
  @IsEnum(UserGender, { message: 'gender must be one of: male, female, other' })
  gender?: UserGender;

  @ApiPropertyOptional({ example: 178 })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined) return undefined;
    if (value === null || (typeof value === 'string' && value.trim() === '')) {
      return null;
    }
    return Number(value);
  })
  @IsNumber({}, { message: 'Height must be a valid number' })
  height?: number | null;

  @ApiPropertyOptional({ example: 'Hindi' })
  @IsOptional()
  @IsString()
  motherTongue?: string;

  @ApiPropertyOptional({ example: 'Hindu' })
  @IsOptional()
  @IsString()
  religion?: string;

  @ApiPropertyOptional({ example: 'Brahmin' })
  @IsOptional()
  @IsString()
  caste?: string;

  @ApiPropertyOptional({ example: 'Gour' })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value,
  )
  @IsString()
  subCaste?: string | null;

  @ApiPropertyOptional({ example: 'Aries / Mesha', description: 'Horoscope / Zodiac / Rashi' })
  @IsOptional()
  @IsString()
  horoscope?: string;

  @ApiPropertyOptional({ example: ['Reading', 'Cricket'], type: [String] })
  @IsOptional()
  @Transform(({ value }) => {
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed)) return parsed;
      } catch {}
      return value.split(',').map((s) => s.trim()).filter(Boolean);
    }
    return value;
  })
  @IsArray()
  hobbies?: string[];

  @ApiPropertyOptional({ example: ['Music', 'Travel'], type: [String] })
  @IsOptional()
  @Transform(({ value }) => {
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed)) return parsed;
      } catch {}
      return value.split(',').map((s) => s.trim()).filter(Boolean);
    }
    return value;
  })
  @IsArray()
  interests?: string[];

  @ApiPropertyOptional({ example: 'Vegetarian' })
  @IsOptional()
  @IsString()
  foodPreference?: string;

  @ApiPropertyOptional({ example: 'Non-smoker' })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value,
  )
  @IsString()
  smokingDrinkingHabit?: string | null;

  @ApiPropertyOptional({ example: 'Daily Gym' })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value,
  )
  @IsString()
  fitnessRoutine?: string | null;

  @ApiPropertyOptional({ example: 'https://facebook.com/rahul' })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value,
  )
  @IsString()
  facebookLink?: string | null;

  @ApiPropertyOptional({ example: 'https://instagram.com/rahul' })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value,
  )
  @IsString()
  instagramLink?: string | null;

  @ApiPropertyOptional({ enum: MaritalStatus })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim().toLowerCase();
    return trimmed === '' ? undefined : trimmed;
  })
  @IsEnum(MaritalStatus, { message: 'maritalStatus must be one of: single, divorced, widowed' })
  maritalStatus?: MaritalStatus;

  @ApiPropertyOptional({ example: 'M.Tech' })
  @IsOptional()
  @IsString()
  education?: string;

  @ApiPropertyOptional({ example: 'IIT Bombay' })
  @IsOptional()
  @IsString()
  educationInstitute?: string;

  @ApiPropertyOptional({ example: 'Senior Software Engineer' })
  @IsOptional()
  @IsString()
  profession?: string;

  @ApiPropertyOptional({ example: 2500000 })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined) return undefined;
    if (value === null || (typeof value === 'string' && value.trim() === '')) {
      return null;
    }
    return Number(value);
  })
  @IsNumber({}, { message: 'Annual income must be a valid number' })
  @Min(0, { message: 'Annual income cannot be negative' })
  annualIncome?: number | null;

  @ApiPropertyOptional({
    example: 'INR',
    default: 'INR',
    description: 'Currency code for annualIncome (e.g. INR, USD, GBP, AED)',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim().toUpperCase();
    return trimmed === '' ? undefined : trimmed;
  })
  @IsString()
  @MaxLength(10, { message: 'incomeCurrency must not exceed 10 characters' })
  incomeCurrency?: string;

  @ApiPropertyOptional({ example: 'Bengaluru' })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value,
  )
  @IsString()
  @MaxLength(150)
  city?: string | null;

  @ApiPropertyOptional({ example: 'Karnataka' })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value,
  )
  @IsString()
  @MaxLength(150)
  state?: string | null;

  @ApiPropertyOptional({ example: 'India' })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value,
  )
  @IsString()
  @MaxLength(150)
  country?: string | null;

  @ApiPropertyOptional({ example: 'Looking for an ambitious life partner.' })
  @IsOptional()
  @IsString()
  aboutMe?: string;

  @ApiPropertyOptional({ example: 'Self' })
  @IsOptional()
  @IsString()
  handledBy?: string;

  @ApiPropertyOptional({ example: 'Suresh Sharma' })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value,
  )
  @IsString()
  relativeName?: string | null;

  @ApiPropertyOptional({ example: 'Father' })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value,
  )
  @IsString()
  relation?: string | null;

  @ApiPropertyOptional({
    example: 'With Parents',
    description: 'Living with e.g. With Parents, Alone, With Family, Relatives',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value,
  )
  @IsString()
  livingWith?: string | null;

  @ApiPropertyOptional({
    example: 'With Parents',
    description: 'Alias for livingWith (living_with)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value,
  )
  @IsString()
  living_with?: string | null;

  @ApiPropertyOptional({
    example: 'With Parents',
    description: 'Alias for livingWith ("living with")',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value,
  )
  @IsString()
  'living with'?: string | null;
}
