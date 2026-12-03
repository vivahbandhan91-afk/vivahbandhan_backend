import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateVenueScheduleDto {
  @ApiPropertyOptional({
    example: 'VBVEN123456',
    description:
      'Vendor ID (Optional if vendor is logged in, required if created by admin)',
  })
  @IsOptional()
  @IsString()
  vendorId?: string;

  @ApiProperty({
    example: '2026-10-15',
    description: 'Scheduled date in YYYY-MM-DD format',
  })
  @IsNotEmpty({ message: 'Date is required (format: YYYY-MM-DD)' })
  @IsString()
  date: string;

  @ApiPropertyOptional({
    example: 'Booked for Wedding Reception (Evening Slot)',
    description: 'Custom note, event details, or reminder for this date',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'Note cannot exceed 1000 characters' })
  note?: string;
}
