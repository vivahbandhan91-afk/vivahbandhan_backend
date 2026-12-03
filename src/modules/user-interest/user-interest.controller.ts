import {
  Controller,
  Post,
  Patch,
  Delete,
  Get,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseIntPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { UserInterestService } from './user-interest.service';
import { SendInterestDto } from './dto/send-interest.dto';
import { QueryInterestDto } from './dto/query-interest.dto';
import { UserJwtAuthGuard } from '../../common/guards/user-jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('User Matrimonial Interests API')
@ApiBearerAuth('user-jwt')
@UseGuards(UserJwtAuthGuard)
@Controller('user/interests')
export class UserInterestController {
  constructor(private readonly interestService: UserInterestService) {}

  // ---------------- 1. SEND INTEREST ---------------- //

  @Post(['send', ''])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Express / Send interest to another matrimonial user (enforces subscription plan quota)',
  })
  @ApiResponse({ status: 200, description: 'Interest sent successfully' })
  @ApiResponse({ status: 400, description: 'Cannot send interest to self or previous interest was declined' })
  @ApiResponse({ status: 403, description: 'Interest limit reached for current plan. Upgrade required.' })
  @ApiResponse({ status: 404, description: 'Target user not found' })
  @ApiResponse({ status: 409, description: 'Interest already sent and pending' })
  sendInterest(
    @CurrentUser('userId') senderUserId: string,
    @Body() dto: SendInterestDto,
  ) {
    return this.interestService.sendInterest(senderUserId, dto);
  }

  // ---------------- 2. ACCEPT INTEREST ---------------- //

  @Patch(['accept/:id', ':id/accept'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept an incoming interest request (e.g. /accept/1)' })
  @ApiParam({ name: 'id', description: 'Interest ID', example: 1 })
  @ApiResponse({ status: 200, description: 'Interest accepted successfully' })
  @ApiResponse({ status: 400, description: 'Only pending interests can be accepted' })
  @ApiResponse({ status: 403, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Interest not found' })
  acceptInterest(
    @CurrentUser('userId') receiverUserId: string,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.interestService.acceptInterest(receiverUserId, id);
  }

  @Post(['accept/:id', ':id/accept'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept an incoming interest request (POST alias)' })
  acceptInterestPost(
    @CurrentUser('userId') receiverUserId: string,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.interestService.acceptInterest(receiverUserId, id);
  }

  // ---------------- 3. DENY / DECLINE INTEREST ---------------- //

  @Patch(['deny/:id', 'reject/:id', 'decline/:id', ':id/deny', ':id/reject', ':id/decline'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Deny / Decline an incoming interest request (e.g. /deny/1)' })
  @ApiParam({ name: 'id', description: 'Interest ID', example: 1 })
  @ApiResponse({ status: 200, description: 'Interest declined successfully' })
  @ApiResponse({ status: 400, description: 'Only pending interests can be declined' })
  @ApiResponse({ status: 403, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Interest not found' })
  denyInterest(
    @CurrentUser('userId') receiverUserId: string,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.interestService.denyInterest(receiverUserId, id);
  }

  @Post(['deny/:id', 'reject/:id', 'decline/:id', ':id/deny', ':id/reject', ':id/decline'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Deny / Decline an incoming interest request (POST alias)' })
  denyInterestPost(
    @CurrentUser('userId') receiverUserId: string,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.interestService.denyInterest(receiverUserId, id);
  }

  // ---------------- 4. CANCEL INTEREST ---------------- //

  @Patch(['cancel/:id', ':id/cancel'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a pending interest you previously sent (e.g. /cancel/1)' })
  @ApiParam({ name: 'id', description: 'Interest ID', example: 1 })
  @ApiResponse({ status: 200, description: 'Interest cancelled successfully' })
  @ApiResponse({ status: 400, description: 'Only pending interests can be cancelled' })
  @ApiResponse({ status: 403, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Interest not found' })
  cancelInterest(
    @CurrentUser('userId') senderUserId: string,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.interestService.cancelInterest(senderUserId, id);
  }

  @Delete(['cancel/:id', ':id'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a pending interest you previously sent (DELETE alias)' })
  cancelInterestDelete(
    @CurrentUser('userId') senderUserId: string,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.interestService.cancelInterest(senderUserId, id);
  }

  // ---------------- 5. LIST RECEIVED INTERESTS ---------------- //

  @Get('received')
  @ApiOperation({
    summary: 'Get list of interests received by logged-in user with sender profile previews',
  })
  @ApiResponse({ status: 200, description: 'Received interests retrieved successfully' })
  getReceivedInterests(
    @CurrentUser('userId') receiverUserId: string,
    @Query() query: QueryInterestDto,
  ) {
    return this.interestService.getReceivedInterests(receiverUserId, query);
  }

  // ---------------- 6. LIST SENT INTERESTS ---------------- //

  @Get('sent')
  @ApiOperation({
    summary: 'Get list of interests sent by logged-in user with receiver profile previews',
  })
  @ApiResponse({ status: 200, description: 'Sent interests retrieved successfully' })
  getSentInterests(
    @CurrentUser('userId') senderUserId: string,
    @Query() query: QueryInterestDto,
  ) {
    return this.interestService.getSentInterests(senderUserId, query);
  }

  // ---------------- 7. CHECK STATUS WITH TARGET USER ---------------- //

  @Get('status/:targetUserId')
  @ApiOperation({
    summary: 'Check connection / interest status between logged-in user and target user',
  })
  @ApiParam({ name: 'targetUserId', description: 'Target user ID (e.g. VB123456)', example: 'VB123456' })
  @ApiResponse({ status: 200, description: 'Status retrieved successfully' })
  getInterestStatusWithUser(
    @CurrentUser('userId') currentUserId: string,
    @Param('targetUserId') targetUserId: string,
  ) {
    return this.interestService.getInterestStatusWithUser(
      currentUserId,
      targetUserId,
    );
  }

  // ---------------- 8. GET USER INTEREST QUOTA ---------------- //

  @Get(['quota', 'my-quota'])
  @ApiOperation({
    summary: 'Get logged-in user interest quota, limit, used, and remaining count',
  })
  @ApiResponse({ status: 200, description: 'Quota retrieved successfully' })
  getMyInterestQuota(@CurrentUser('userId') userId: string) {
    return this.interestService.getMyInterestQuota(userId);
  }
}
