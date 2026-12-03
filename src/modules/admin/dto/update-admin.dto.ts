import { IsBoolean, IsEmail, IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { AdminRole } from '../../../common/enums/admin-role.enum';

export class UpdateAdminDto {
  @ApiPropertyOptional({
    example: 'Johnathan Doe',
    description: 'Updated name of admin',
  })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({
    example: 'admin@triportravel.com',
    description: 'Updated email of admin',
  })
  @IsOptional()
  @IsEmail({}, { message: 'Invalid email format' })
  email?: string;

  @ApiPropertyOptional({
    example: '9876543210',
    description: 'Phone number of admin',
  })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({
    enum: AdminRole,
    description: 'Updated role',
  })
  @IsOptional()
  @IsEnum(AdminRole, { message: 'Invalid role provided' })
  role?: AdminRole;

  @ApiPropertyOptional({
    example: true,
    description: 'Active status of admin account',
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

