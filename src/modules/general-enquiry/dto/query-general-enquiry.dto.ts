import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { GeneralEnquiryStatus } from '../entities/general-enquiry.entity';

export class QueryGeneralEnquiryDto {
  @ApiPropertyOptional({ example: 1, default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number = 1;

  @ApiPropertyOptional({ example: 20, default: 20 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  limit?: number = 20;

  @ApiPropertyOptional({
    enum: GeneralEnquiryStatus,
    description: 'Filter enquiries by status (new or contacted)',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEnum(GeneralEnquiryStatus)
  @IsOptional()
  status?: GeneralEnquiryStatus;

  @ApiPropertyOptional({
    example: 'Amit',
    description: 'Search by name, phone, email, message, or enquiryId',
  })
  @IsString()
  @IsOptional()
  search?: string;
}
