import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { InterestStatus } from '../enums/interest-status.enum';

export enum InterestStatusQuery {
  ALL = 'ALL',
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  DENIED = 'DENIED',
  CANCELLED = 'CANCELLED',
}

export class QueryInterestDto {
  @ApiPropertyOptional({
    description: 'Filter interests by status',
    enum: InterestStatusQuery,
    default: InterestStatusQuery.ALL,
  })
  @IsOptional()
  @IsEnum(InterestStatusQuery)
  status?: InterestStatusQuery = InterestStatusQuery.ALL;

  @ApiPropertyOptional({
    description: 'Page number for pagination',
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Number of items per page',
    default: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 10;
}
