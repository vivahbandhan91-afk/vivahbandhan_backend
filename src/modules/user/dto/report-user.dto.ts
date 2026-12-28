import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export class ReportUserDto {
  @ApiProperty({
    example: 'Fake profile or inappropriate behavior',
    description: 'Reason for reporting the user',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Report reason is required' })
  @MaxLength(200, { message: 'Reason must not exceed 200 characters' })
  reason: string;

  @ApiPropertyOptional({
    example: 'User sent spam messages in chat.',
    description: 'Optional additional details',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(1000, { message: 'Details must not exceed 1000 characters' })
  details?: string;
}
