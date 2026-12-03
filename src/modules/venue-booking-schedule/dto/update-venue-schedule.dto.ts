import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateVenueScheduleDto {
  @ApiPropertyOptional({
    example: '2026-10-16',
    description: 'Updated date in YYYY-MM-DD format',
  })
  @IsOptional()
  @IsString()
  date?: string;

  @ApiPropertyOptional({
    example: 'Rescheduled: Wedding Reception & Sangeet Ceremony',
    description: 'Updated note / description',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'Note cannot exceed 1000 characters' })
  note?: string;
}
