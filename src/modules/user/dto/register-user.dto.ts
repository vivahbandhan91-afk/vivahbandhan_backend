import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { UserGender } from '../../../common/enums/user-gender.enum';

export class RegisterUserDto {
  @ApiProperty({
    example: 'Rahul',
    description: 'First name of user (alphabetical characters only, no spaces)',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'First name is required' })
  @Matches(/^[A-Za-z]+$/, {
    message: 'First name must contain only alphabetical characters (no spaces)',
  })
  first_name: string;

  @ApiProperty({
    example: 'Sharma',
    description: 'Last name of user (alphabetical characters only, no spaces)',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Last name is required' })
  @Matches(/^[A-Za-z]+$/, {
    message: 'Last name must contain only alphabetical characters (no spaces)',
  })
  last_name: string;

  @ApiProperty({ example: '1998-05-15', description: 'Date of birth (YYYY-MM-DD)' })
  @IsNotEmpty({ message: 'Date of birth is required' })
  dateOfBirth: string;

  @ApiProperty({ enum: UserGender, example: UserGender.MALE })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsNotEmpty({ message: 'Gender is required' })
  @IsEnum(UserGender, { message: 'gender must be one of: male, female, other' })
  gender: UserGender;

  @ApiProperty({
    example: 'Self',
    description: "Profile handled by: 'Self' or 'Family Member'",
    enum: ['Self', 'Family Member', 'Parent', 'Sibling', 'Relative'],
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Profile handled by is required' })
  handledBy: string;

  @ApiPropertyOptional({
    example: 'Suresh Sharma',
    description: 'Name of the person handling the profile (required if handledBy is not Self)',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  relativeName?: string;

  @ApiProperty({ example: '9876543210', description: 'Phone number (10 digits starting with 6-9, unique)' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Phone number is required' })
  @Matches(/^[6-9]\d{9}$/, {
    message: 'Enter a valid 10 digit phone number',
  })
  phone: string;

  @ApiProperty({
    example: 'rahul@gmail.com',
    description: 'Gmail address (required, unique, must end with @gmail.com)',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsNotEmpty({ message: 'Email is required' })
  @IsEmail({}, { message: 'Invalid email address' })
  @Matches(/^[a-zA-Z0-9._%+-]+@gmail\.com$/i, {
    message: 'Email must be a valid @gmail.com address',
  })
  email: string;

  @ApiProperty({
    example: 'Password@123',
    description:
      'Password (min 8 characters, at least 1 uppercase letter, 1 number and 1 special character)',
  })
  @IsString()
  @IsNotEmpty({ message: 'Password is required' })
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @Matches(/^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).+$/, {
    message:
      'Password must contain at least 1 uppercase letter, 1 number, and 1 special character',
  })
  password: string;
}
