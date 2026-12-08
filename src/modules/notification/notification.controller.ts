import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { NotificationService } from './notification.service';
import { QueryNotificationDto } from './dto/query-notification.dto';
import { UserJwtAuthGuard } from '../../common/guards/user-jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('User Notifications API')
@ApiBearerAuth('user-jwt')
@UseGuards(UserJwtAuthGuard)
@Controller(['notifications', 'user/notifications'])
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get()
  @ApiOperation({
    summary: 'Get incoming notifications for logged-in user with unread count',
  })
  @ApiResponse({ status: 200, description: 'Notifications list retrieved' })
  getMyNotifications(
    @CurrentUser('userId') userId: string,
    @Query() query: QueryNotificationDto,
  ) {
    return this.notificationService.getUserNotifications(userId, query);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Get unread notification badge count' })
  @ApiResponse({ status: 200, description: 'Unread count returned' })
  getUnreadCount(@CurrentUser('userId') userId: string) {
    return this.notificationService.getUnreadCount(userId);
  }

  @Patch('read-all')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark all notifications as read (clears all)' })
  @ApiResponse({ status: 200, description: 'All notifications cleared' })
  markAllAsRead(@CurrentUser('userId') userId: string) {
    return this.notificationService.markAllAsRead(userId);
  }

  @Patch(['read/:id', ':id/read'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark a single notification as read (deletes it)' })
  @ApiParam({ name: 'id', example: 1, description: 'Notification ID' })
  @ApiResponse({ status: 200, description: 'Notification marked as read and cleared' })
  @ApiResponse({ status: 404, description: 'Notification not found' })
  markAsRead(
    @CurrentUser('userId') userId: string,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.notificationService.markAsRead(userId, id);
  }
}
