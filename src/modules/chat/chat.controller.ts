import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { ChatService } from './chat.service';
import { SendMessageDto } from './dto/send-message.dto';
import { ChatHistoryQueryDto } from './dto/chat-history-query.dto';
import { MarkReadDto } from './dto/mark-read.dto';
import { UserJwtAuthGuard } from '../../common/guards/user-jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Real-Time 1-to-1 User Chat API')
@ApiBearerAuth('user-jwt')
@UseGuards(UserJwtAuthGuard)
@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('conversations')
  @ApiOperation({
    summary: 'Get all conversation threads for logged-in user',
    description:
      'Returns a list of active conversations with partner details (name, photo, city, profession), last message snippet, and unread message count.',
  })
  @ApiResponse({ status: 200, description: 'List of conversations' })
  async getConversations(@CurrentUser('userId') userId: string) {
    const data = await this.chatService.getConversations(userId);
    return {
      message: 'Conversations retrieved successfully',
      ...data,
    };
  }

  @Get('history/:targetUserId')
  @ApiOperation({
    summary: 'Get paginated chat message history with a specific user',
    description:
      'Fetches messages in chronological order between the logged-in user and targetUserId.',
  })
  @ApiParam({
    name: 'targetUserId',
    example: 'VB123456',
    description: 'Partner Matrimonial User ID',
  })
  @ApiResponse({ status: 200, description: 'Chat message history' })
  async getChatHistory(
    @CurrentUser('userId') userId: string,
    @Param('targetUserId') targetUserId: string,
    @Query() query: ChatHistoryQueryDto,
  ) {
    const data = await this.chatService.getChatHistory(
      userId,
      targetUserId,
      query,
    );
    return {
      message: 'Chat history retrieved successfully',
      ...data,
    };
  }

  @Post('send')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Send a chat message via REST API (fallback / HTTP clients)',
    description:
      'Validates chat quotas (Free user: max 5 messages total, Subscribed user: plan quota/unlimited), persists message, and returns updated quota.',
  })
  @ApiResponse({
    status: 200,
    description: 'Message sent successfully with quota info',
  })
  @ApiResponse({
    status: 403,
    description: 'Message quota exceeded or chat not enabled in plan',
  })
  async sendMessage(
    @CurrentUser('userId') userId: string,
    @Body() dto: SendMessageDto,
  ) {
    const result = await this.chatService.sendMessage(userId, dto);
    return {
      message: 'Message sent successfully',
      data: result.message,
      quota: result.quota,
      recipient: result.recipient,
    };
  }

  @Post('mark-read/:targetUserId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Mark all unread messages from a user as read',
  })
  @ApiParam({
    name: 'targetUserId',
    example: 'VB123456',
    description: 'Partner Matrimonial User ID whose messages should be marked read',
  })
  @ApiResponse({ status: 200, description: 'Messages marked as read' })
  async markMessagesAsRead(
    @CurrentUser('userId') userId: string,
    @Param('targetUserId') targetUserId: string,
    @Body() dto?: MarkReadDto,
  ) {
    const result = await this.chatService.markMessagesAsRead(
      userId,
      targetUserId,
      dto?.messageIds,
    );
    return result;
  }

  @Get('quota')
  @ApiOperation({
    summary: 'Get remaining chat message quota for logged-in user',
    description:
      'Returns message limit status: Free tier (max 5 messages lifetime) or Subscribed plan limits.',
  })
  @ApiResponse({ status: 200, description: 'Live quota status' })
  async getChatQuota(@CurrentUser('userId') userId: string) {
    const quota = await this.chatService.getChatQuota(userId);
    return {
      message: 'Chat quota retrieved successfully',
      data: quota,
    };
  }

  @Get('unread-count')
  @ApiOperation({
    summary: 'Get total unread message badge count across all conversations',
  })
  @ApiResponse({ status: 200, description: 'Total unread count' })
  async getUnreadCount(@CurrentUser('userId') userId: string) {
    const count = await this.chatService.getUnreadCount(userId);
    return {
      message: 'Unread count retrieved successfully',
      data: count,
    };
  }
}
