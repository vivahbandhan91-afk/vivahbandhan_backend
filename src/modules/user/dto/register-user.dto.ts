import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  Max,
  MinLength,
  IsArray,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { UserGender } from '../../../common/enums/user-gender.enum';
import { MaritalStatus } from '../../../common/enums/marital-status.enum';

export class RegisterUserDto {
  @ApiProperty({ example: 'Rahul', description: 'First name of user' })
  @IsString()
  @IsNotEmpty({ message: 'First name is required' })
  first_name: string;

  @ApiPropertyOptional({ example: 'Sharma', description: 'Last name of user' })
  @IsOptional()
  @IsString()
  last_name?: string;

  @ApiProperty({ example: '1998-05-15', description: 'Date of birth (YYYY-MM-DD)' })
  @IsNotEmpty({ message: 'Date of birth is required' })
  dateOfBirth: string;

  @ApiProperty({ example: '9876543210', description: 'Phone number (unique)' })
  @IsString()
  @IsNotEmpty({ message: 'Phone number is required' })
  phone: string;

  @ApiProperty({ example: 'Password@123', description: 'Password (min 8 characters)' })
  @IsString()
  @IsNotEmpty({ message: 'Password is required' })
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  password: string;

  @ApiPropertyOptional({ example: 'rahul@example.com', description: 'Email address (optional, unique)' })
  @IsOptional()
  @IsEmail({}, { message: 'Invalid email address' })
  email?: string;

  @ApiPropertyOptional({ enum: UserGender, example: UserGender.MALE })
  @IsOptional()
  @IsEnum(UserGender)
  gender?: UserGender;

  @ApiPropertyOptional({ example: 175, description: 'Height in cm (100 - 250)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  height?: number;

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
  @IsString()
  subCaste?: string;

  @ApiPropertyOptional({ example: 'Aries / Mesha', description: 'Horoscope / Zodiac / Rashi' })
  @IsOptional()
  @IsString()
  horoscope?: string;

  @ApiPropertyOptional({ example: ['Reading', 'Cricket'], type: [String] })
  @IsOptional()
  @IsArray()
  hobbies?: string[];

  @ApiPropertyOptional({ example: ['Music', 'Travel'], type: [String] })
  @IsOptional()
  @IsArray()
  interests?: string[];

  @ApiPropertyOptional({ example: 'Vegetarian' })
  @IsOptional()
  @IsString()
  foodPreference?: string;

  @ApiPropertyOptional({ example: 'Non-smoker' })
  @IsOptional()
  @IsString()
  smokingDrinkingHabit?: string;

  @ApiPropertyOptional({ example: 'Daily Yoga' })
  @IsOptional()
  @IsString()
  fitnessRoutine?: string;

  @ApiPropertyOptional({ example: 'https://facebook.com/rahul' })
  @IsOptional()
  @IsString()
  facebookLink?: string;

  @ApiPropertyOptional({ example: 'https://instagram.com/rahul' })
  @IsOptional()
  @IsString()
  instagramLink?: string;

  @ApiPropertyOptional({ enum: MaritalStatus, default: MaritalStatus.SINGLE })
  @IsOptional()
  @IsEnum(MaritalStatus)
  maritalStatus?: MaritalStatus;

  @ApiPropertyOptional({ example: 'B.Tech' })
  @IsOptional()
  @IsString()
  education?: string;

  @ApiPropertyOptional({ example: 'IIT Delhi' })
  @IsOptional()
  @IsString()
  educationInstitute?: string;

  @ApiPropertyOptional({ example: 'Software Engineer' })
  @IsOptional()
  @IsString()
  profession?: string;

  @ApiPropertyOptional({ example: 1500000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  annualIncome?: number;

  @ApiPropertyOptional({ example: 'New Delhi' })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional({ example: 'Delhi' })
  @IsOptional()
  @IsString()
  state?: string;

  @ApiPropertyOptional({ example: 'India', default: 'India' })
  @IsOptional()
  @IsString()
  country?: string;

  @ApiPropertyOptional({ example: 'A simple and career-oriented person.' })
  @IsOptional()
  @IsString()
  aboutMe?: string;

  @ApiPropertyOptional({
    example: 'Self',
    description: "Profile handled by: 'Self' or 'Family Member'",
    enum: ['Self', 'Family Member', 'Parent', 'Sibling', 'Relative'],
  })
  @IsOptional()
  @IsString()
  handledBy?: string;

  @ApiPropertyOptional({
    example: 'Suresh Sharma',
    description: 'Name of the family member (required if handledBy is Family Member)',
  })
  @IsOptional()
  @IsString()
  relativeName?: string;

  @ApiPropertyOptional({
    example: 'Father',
    description: 'Relation with candidate e.g. Father, Mother, Brother, Sister (required if handledBy is Family Member)',
  })
  @IsOptional()
  @IsString()
  relation?: string;

  @ApiPropertyOptional({ example: 'REF12345', description: 'Referral code of inviting user' })
  @IsOptional()
  @IsString()
  referralCode?: string;

  @ApiPropertyOptional({
    example: 'With Parents',
    description: 'Living with e.g. With Parents, Alone, With Family, Relatives',
  })
  @IsOptional()
  @IsString()
  livingWith?: string;

  @ApiPropertyOptional({
    example: 'With Parents',
    description: 'Alias for livingWith (living_with)',
  })
  @IsOptional()
  @IsString()
  living_with?: string;

  @ApiPropertyOptional({
    example: 'With Parents',
    description: 'Alias for livingWith ("living with")',
  })
  @IsOptional()
  @IsString()
  'living with'?: string;
}
