import { IsEnum, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { ProfileStatus } from '../../../common/enums/profile-status.enum';

export class UpdateProfileStatusDto {
  @ApiProperty({
    enum: ProfileStatus,
    example: ProfileStatus.VERIFIED,
    description: 'New profile status (verified, unverified, blocked)',
  })
  @IsEnum(ProfileStatus, {
    message: 'profile_status must be one of: verified, unverified, blocked',
  })
  @IsNotEmpty({ message: 'Profile status is required' })
  profile_status: ProfileStatus;
}
