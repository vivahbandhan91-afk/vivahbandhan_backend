import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class SendInterestDto {
  @ApiProperty({
    description: 'Target user ID to express/send interest to (e.g. VB123456)',
    example: 'VB123456',
  })
  @IsNotEmpty()
  @IsString()
  receiverUserId: string;

  @ApiPropertyOptional({
    description: 'Optional personal greeting or note with the interest',
    example: 'Hi! I found your profile very interesting and would love to connect.',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  message?: string;
}
