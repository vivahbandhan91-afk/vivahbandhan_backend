import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { ChatMessageType } from '../entities/chat-message.entity';

export class SendMessageDto {
  @ApiPropertyOptional({
    example: 'VB123456',
    description: 'Target recipient Matrimonial User ID',
  })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  toUserId?: string;

  @ApiPropertyOptional({
    example: 'VB123456',
    description: 'Alias for toUserId (compatibility with receiverId)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  receiverId?: string;

  @ApiProperty({
    example: 'Hello, I came across your profile and would love to connect!',
    description: 'Text content of the message',
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(5000)
  message: string;

  @ApiPropertyOptional({
    enum: ChatMessageType,
    default: ChatMessageType.TEXT,
    description: 'Type of the message (TEXT, IMAGE, AUDIO, PROPOSAL, LOCATION)',
  })
  @IsOptional()
  @IsEnum(ChatMessageType)
  messageType?: ChatMessageType;

  @ApiPropertyOptional({
    example: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
    description: 'Optional media/image URL',
  })
  @IsOptional()
  @IsString()
  mediaUrl?: string;

  @ApiPropertyOptional({
    example: { proposalId: 101 },
    description: 'Optional additional metadata',
  })
  @IsOptional()
  metadata?: Record<string, any>;
}
