import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginOtpDto {
  @ApiProperty({
    example: '9876543210',
    description: 'Registered phone number to receive login OTP',
  })
  @IsString()
  @IsNotEmpty({ message: 'Phone number is required' })
  phone: string;
}
