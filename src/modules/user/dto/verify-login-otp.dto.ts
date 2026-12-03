import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VerifyLoginOtpDto {
  @ApiProperty({
    example: '9876543210',
    description: 'Registered phone number',
  })
  @IsString()
  @IsNotEmpty({ message: 'Phone number is required' })
  phone: string;

  @ApiProperty({
    example: '1234',
    description: '4-digit login OTP',
  })
  @IsString()
  @IsNotEmpty({ message: 'OTP is required' })
  otp: string;
}
