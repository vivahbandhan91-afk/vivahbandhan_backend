import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsInt, IsOptional } from 'class-validator';

export class MarkReadDto {
  @ApiPropertyOptional({
    description: 'Specific message IDs to mark as read (if omitted, marks all unread messages from this user)',
    type: [Number],
    example: [1, 2, 3],
  })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  messageIds?: number[];
}
