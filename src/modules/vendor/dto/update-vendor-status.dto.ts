import { IsBoolean, IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { VendorStatus } from '../../../common/enums/vendor-status.enum';

export class UpdateVendorStatusDto {
  @ApiPropertyOptional({
    enum: VendorStatus,
    example: 'approved',
    description: 'Vendor status: approved, blocked, pending, rejected (or verified, unverified)',
  })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({
    example: 'approve',
    description: 'Action alias: approve, block, reject, verify, unblock',
  })
  @IsOptional()
  @IsString()
  action?: string;

  @ApiPropertyOptional({
    example: 'approved',
    description: 'Profile status alias',
  })
  @IsOptional()
  @IsString()
  profile_status?: string;

  @ApiPropertyOptional({
    example: true,
    description: 'Is vendor active / not blocked boolean flag',
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
