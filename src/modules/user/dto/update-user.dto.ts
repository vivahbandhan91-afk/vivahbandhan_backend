import {
  IsEmail,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  Max,
  IsArray,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { UserGender } from '../../../common/enums/user-gender.enum';
import { MaritalStatus } from '../../../common/enums/marital-status.enum';

export class UpdateUserDto {
  @ApiPropertyOptional({ example: 'Rahul' })
  @IsOptional()
  @IsString()
  first_name?: string;

  @ApiPropertyOptional({ example: 'Sharma' })
  @IsOptional()
  @IsString()
  last_name?: string;

  @ApiPropertyOptional({ example: '1998-05-15' })
  @IsOptional()
  dateOfBirth?: string;

  @ApiPropertyOptional({ example: 'rahul.new@example.com' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ enum: UserGender })
  @IsOptional()
  @IsEnum(UserGender)
  gender?: UserGender;

  @ApiPropertyOptional({ example: 178 })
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
  @IsString()
  smokingDrinkingHabit?: string;

  @ApiPropertyOptional({ example: 'Daily Gym' })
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

  @ApiPropertyOptional({ enum: MaritalStatus })
  @IsOptional()
  @IsEnum(MaritalStatus)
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
  @Type(() => Number)
  @IsNumber()
  annualIncome?: number;

  @ApiPropertyOptional({ example: 'Bengaluru' })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional({ example: 'Karnataka' })
  @IsOptional()
  @IsString()
  state?: string;

  @ApiPropertyOptional({ example: 'India' })
  @IsOptional()
  @IsString()
  country?: string;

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
  @IsString()
  relativeName?: string;

  @ApiPropertyOptional({ example: 'Father' })
  @IsOptional()
  @IsString()
  relation?: string;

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
