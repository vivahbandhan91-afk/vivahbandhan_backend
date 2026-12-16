import { IsNotEmpty, IsString, Matches, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ChangeUserPasswordDto {
  @ApiProperty({
    example: 'NewPassword@2026',
    description:
      'New password (min 8 characters, at least 1 number and 1 special character)',
  })
  @IsString()
  @IsNotEmpty({ message: 'New password is required' })
  @MinLength(8, { message: 'New password must be at least 8 characters' })
  @Matches(/^(?=.*\d)(?=.*[^A-Za-z0-9\s]).+$/, {
    message:
      'New password must contain at least 1 number and 1 special character',
  })
  newPassword: string;
}
