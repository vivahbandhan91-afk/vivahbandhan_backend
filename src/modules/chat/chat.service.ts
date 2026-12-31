import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { ChatMessage, ChatMessageType } from './entities/chat-message.entity';
import { User } from '../user/entities/user.entity';
import { UserSubscriptionPlanService } from '../user-subscription-plan/user-subscription-plan.service';
import { NotificationService } from '../notification/notification.service';
import { NotificationType } from '../notification/entities/user-notification.entity';
import { SendMessageDto } from './dto/send-message.dto';
import { ChatHistoryQueryDto } from './dto/chat-history-query.dto';

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    @InjectRepository(ChatMessage)
    private readonly chatMessageRepository: Repository<ChatMessage>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly subscriptionPlanService: UserSubscriptionPlanService,
    private readonly notificationService: NotificationService,
  ) {}

  /**
   * Enforce that both users have active chat-enabled subscriptions (chatsAccess: true)
   * and a mutually accepted interest (status = 'accepted') in either direction.
   */
  private async ensureConnectedChatAccess(
    currentUserId: string,
    targetUserId: string,
  ) {
    // 1. Check user-to-user block
    try {
      const blockedRows = await this.userRepository.manager.query(
        'SELECT id FROM user_blocks WHERE (blockerUserId = ? AND blockedUserId = ?) OR (blockerUserId = ? AND blockedUserId = ?) LIMIT 1',
        [currentUserId, targetUserId, targetUserId, currentUserId],
      );
      if (blockedRows && blockedRows.length > 0) {
        throw new ForbiddenException(
          'You cannot chat because one of you has blocked the other.',
        );
      }
    } catch (err: any) {
      if (err instanceof ForbiddenException) throw err;
    }

    // 2. Require BOTH users to have an active subscription with chatsAccess: true
    const [currentChat, targetChat] = await Promise.all([
      this.subscriptionPlanService.canChat(currentUserId),
      this.subscriptionPlanService.canChat(targetUserId),
    ]);

    if (!currentChat?.canChat) {
      throw new ForbiddenException(
        currentChat?.reason ||
          'Direct chat is only available on Premium and Luxor subscription plans. Please upgrade your plan.',
      );
    }

    if (!targetChat?.canChat) {
      throw new ForbiddenException(
        'You can chat only when both users have an active Premium or Luxor subscription plan.',
      );
    }

    // 3. Require a mutually accepted/connected user_interests record (either direction)
    const acceptedRows = await this.userRepository.manager.query(
      "SELECT id FROM user_interests WHERE status = 'accepted' AND ((senderUserId = ? AND receiverUserId = ?) OR (senderUserId = ? AND receiverUserId = ?)) LIMIT 1",
      [currentUserId, targetUserId, targetUserId, currentUserId],
    );

    if (!acceptedRows || acceptedRows.length === 0) {
      throw new ForbiddenException(
        'You can chat only after your interest request is accepted and both users are connected.',
      );
    }
  }

  /**
   * Send a direct 1-to-1 message (requires both users subscribed with chatsAccess and mutually accepted interest)
   */
  async sendMessage(senderUserId: string, dto: SendMessageDto) {
    const toUserId = (dto.toUserId || dto.receiverId || '').trim();
    if (!toUserId) {
      throw new BadRequestException('Recipient userId (toUserId or receiverId) is required');
    }

    if (senderUserId === toUserId) {
      throw new BadRequestException('You cannot send messages to yourself');
    }

    const messageText = (dto.message || (dto as any).text || '').trim();
    if (!messageText) {
      throw new BadRequestException('Message text cannot be empty');
    }

    // 1. Verify recipient user exists and is active
    const recipient = await this.userRepository.findOne({
      where: { userId: toUserId },
    });

    if (!recipient || !recipient.isActive) {
      throw new NotFoundException(`Recipient user '${toUserId}' not found or is inactive`);
    }

    // 2. Enforce block check, both users' chatsAccess subscription, and accepted interest
    await this.ensureConnectedChatAccess(senderUserId, toUserId);

    const quota = await this.getChatQuota(senderUserId);

    // 3. Create and save message
    const chatMessage = this.chatMessageRepository.create({
      senderUserId,
      receiverUserId: toUserId,
      message: messageText,
      messageType: dto.messageType || ChatMessageType.TEXT,
      mediaUrl: dto.mediaUrl,
      metadata: dto.metadata,
      isRead: false,
      isDelivered: false,
    });

    const savedMessage = await this.chatMessageRepository.save(chatMessage);

    // If subscribed, increment chatMessagesUsed in user_subscriptions table
    if (quota.isSubscribed) {
      await this.userRepository.manager.query(
        'UPDATE user_subscriptions SET chatMessagesUsed = COALESCE(chatMessagesUsed, 0) + 1 WHERE userId = ? AND status = "ACTIVE"',
        [senderUserId],
      ).catch(() => {});
    }

    // Fetch fresh post-send quota
    const freshQuota = await this.getChatQuota(senderUserId);

    this.logger.log(
      `[CHAT MESSAGE] From: ${senderUserId} -> To: ${toUserId} | ID: ${savedMessage.id} | Plan: ${freshQuota.planName} | Remaining: ${freshQuota.remaining}`,
    );

    // Trigger incoming notification for message recipient
    const sender = await this.userRepository.findOne({
      where: { userId: senderUserId },
      select: ['userId', 'first_name', 'last_name'],
    });
    const senderName = sender
      ? `${sender.first_name || ''} ${sender.last_name || ''}`.trim() || senderUserId
      : senderUserId;
    const preview =
      messageText.length > 100
        ? `${messageText.slice(0, 97)}...`
        : messageText;

    await this.notificationService.createNotification({
      userId: toUserId,
      type: NotificationType.NEW_MESSAGE,
      title: `New Message from ${senderName}`,
      message: preview,
      actorUserId: senderUserId,
      referenceId: `chat_${savedMessage.id}`,
      redirectUrl: `/chat/${senderUserId}`,
    });

    return {
      message: savedMessage,
      quota: freshQuota,
      recipient: {
        userId: recipient.userId,
        name: `${recipient.first_name || ''} ${recipient.last_name || ''}`.trim(),
        profilePhoto: recipient.profilePhoto,
        city: recipient.city,
      },
    };
  }

  /**
   * Get all conversation threads for a user with recent message, unread count, and partner profile details
   */
  async getConversations(userId: string) {
    // Find all distinct partner IDs who either sent or received messages with this user
    const rawPartners = await this.chatMessageRepository
      .createQueryBuilder('msg')
      .select(
        'CASE WHEN msg.senderUserId = :userId THEN msg.receiverUserId ELSE msg.senderUserId END',
        'partnerId',
      )
      .addSelect('MAX(msg.id)', 'lastMessageId')
      .where('msg.senderUserId = :userId OR msg.receiverUserId = :userId', {
        userId,
      })
      .groupBy('partnerId')
      .orderBy('lastMessageId', 'DESC')
      .getRawMany();

    if (!rawPartners || rawPartners.length === 0) {
      return {
        total: 0,
        conversations: [],
      };
    }

    const partnerIds = rawPartners.map((r) => r.partnerId);
    const lastMessageIds = rawPartners.map((r) => Number(r.lastMessageId));

    // Batch fetch partners, last messages, and unread counts in parallel
    const [partners, lastMessages, unreadCounts] = await Promise.all([
      this.userRepository.find({
        where: { userId: In(partnerIds) },
        select: [
          'userId',
          'first_name',
          'last_name',
          'profilePhoto',
          'gender',
          'age',
          'city',
          'state',
          'profession',
          'maritalStatus',
        ],
      }),
      this.chatMessageRepository.find({
        where: { id: In(lastMessageIds) },
      }),
      this.chatMessageRepository
        .createQueryBuilder('msg')
        .select('msg.senderUserId', 'partnerId')
        .addSelect('COUNT(*)', 'unreadCount')
        .where('msg.receiverUserId = :userId AND msg.isRead = false', { userId })
        .groupBy('msg.senderUserId')
        .getRawMany(),
    ]);

    const partnerMap = new Map(partners.map((p) => [p.userId, p]));
    const lastMessageMap = new Map(lastMessages.map((m) => [Number(m.id), m]));
    const unreadMap = new Map(
      unreadCounts.map((u) => [u.partnerId, Number(u.unreadCount)]),
    );

    const conversations = rawPartners
      .map((r) => {
        const partner = partnerMap.get(r.partnerId);
        const lastMsg = lastMessageMap.get(Number(r.lastMessageId));
        if (!lastMsg) return null;

        return {
          partner: {
            userId: r.partnerId,
            name: partner
              ? `${partner.first_name || ''} ${partner.last_name || ''}`.trim()
              : `User ${r.partnerId}`,
            profilePhoto: partner?.profilePhoto || null,
            gender: partner?.gender || null,
            age: partner?.age || null,
            city: partner?.city || null,
            state: partner?.state || null,
            profession: partner?.profession || null,
            maritalStatus: partner?.maritalStatus || null,
          },
          lastMessage: {
            id: lastMsg.id,
            senderUserId: lastMsg.senderUserId,
            receiverUserId: lastMsg.receiverUserId,
            message: lastMsg.message,
            messageType: lastMsg.messageType,
            isRead: lastMsg.isRead,
            createdAt: lastMsg.createdAt,
            isMine: lastMsg.senderUserId === userId,
          },
          unreadCount: unreadMap.get(r.partnerId) || 0,
        };
      })
      .filter(Boolean);

    return {
      total: conversations.length,
      conversations,
    };
  }

  /**
   * Retrieve paginated chat history between two users
   */
  async getChatHistory(
    userId: string,
    targetUserId: string,
    query: ChatHistoryQueryDto,
  ) {
    const page = Number(query.page || 1);
    const limit = Number(query.limit || 50);
    const skip = (page - 1) * limit;

    // Verify target user exists
    const targetUser = await this.userRepository.findOne({
      where: { userId: targetUserId },
      select: [
        'userId',
        'first_name',
        'last_name',
        'profilePhoto',
        'gender',
        'age',
        'city',
        'profession',
      ],
    });

    if (!targetUser) {
      throw new NotFoundException(`User '${targetUserId}' not found`);
    }

    // Enforce both users' chatsAccess subscription and mutually accepted interest
    await this.ensureConnectedChatAccess(userId, targetUserId);

    const qb = this.chatMessageRepository
      .createQueryBuilder('msg')
      .where(
        '((msg.senderUserId = :userId AND msg.receiverUserId = :targetUserId) OR (msg.senderUserId = :targetUserId AND msg.receiverUserId = :userId))',
        { userId, targetUserId },
      );

    if (query.beforeMessageId) {
      qb.andWhere('msg.id < :beforeMessageId', {
        beforeMessageId: query.beforeMessageId,
      });
    }

    qb.orderBy('msg.createdAt', 'DESC')
      .skip(skip)
      .take(limit);

    const [rawMessages, totalCount] = await qb.getManyAndCount();

    // Reverse to chronological order (oldest to newest) for smooth chat UI rendering
    const messages = [...rawMessages].reverse().map((m) => ({
      ...m,
      isMine: m.senderUserId === userId,
    }));

    return {
      targetUser: {
        userId: targetUser.userId,
        name: `${targetUser.first_name || ''} ${targetUser.last_name || ''}`.trim(),
        profilePhoto: targetUser.profilePhoto,
        gender: targetUser.gender,
        age: targetUser.age,
        city: targetUser.city,
        profession: targetUser.profession,
      },
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
        hasMore: skip + rawMessages.length < totalCount,
      },
      messages,
    };
  }

  /**
   * Mark all unread messages from a partner as read
   */
  async markMessagesAsRead(
    currentUserId: string,
    targetUserId: string,
    messageIds?: number[],
  ) {
    const qb = this.chatMessageRepository
      .createQueryBuilder()
      .update(ChatMessage)
      .set({ isRead: true, readAt: new Date() })
      .where('receiverUserId = :currentUserId AND senderUserId = :targetUserId AND isRead = false', {
        currentUserId,
        targetUserId,
      });

    if (Array.isArray(messageIds) && messageIds.length > 0) {
      qb.andWhere('id IN (:...messageIds)', { messageIds });
    }

    const result = await qb.execute();

    return {
      message: 'Messages marked as read',
      affectedCount: result.affected || 0,
      readerUserId: currentUserId,
      partnerUserId: targetUserId,
    };
  }

  /**
   * Mark message as delivered
   */
  async markMessagesAsDelivered(receiverUserId: string, messageIds: number[]) {
    if (!messageIds || messageIds.length === 0) return;

    await this.chatMessageRepository
      .createQueryBuilder()
      .update(ChatMessage)
      .set({ isDelivered: true, deliveredAt: new Date() })
      .where('receiverUserId = :receiverUserId AND id IN (:...messageIds) AND isDelivered = false', {
        receiverUserId,
        messageIds,
      })
      .execute();
  }

  /**
   * Get total unread message badge count across all conversations
   */
  async getUnreadCount(userId: string) {
    const unreadCount = await this.chatMessageRepository.count({
      where: {
        receiverUserId: userId,
        isRead: false,
      },
    });

    return {
      userId,
      unreadCount,
    };
  }

  /**
   * Get current chat quota status for the user
   * (Subscribed plans get unlimited chat; free users get a 5-message trial)
   */
  async getChatQuota(userId: string) {
    try {
      const subQuota = await this.subscriptionPlanService.canChat(userId);

      // If active paid subscription has chat enabled
      if (subQuota.isSubscribed && subQuota.canChat) {
        return {
          allowed: true,
          canChat: true,
          isSubscribed: true,
          planName: subQuota.planName,
          isUnlimited: true,
          total: 'Unlimited',
          used: (subQuota as any).used ?? 0,
          remaining: 'Unlimited',
          message: 'Active subscription with unlimited direct messaging',
        };
      }
    } catch (err: any) {
      this.logger.warn(`Error checking subscription for user ${userId}: ${err.message}`);
    }

    // Free / Base plan user: Chat is disabled
    return {
      allowed: false,
      canChat: false,
      isSubscribed: false,
      planName: 'Base Plan',
      isUnlimited: false,
      total: 0,
      used: 0,
      remaining: 0,
      message:
        'Direct chat is only available on Premium and Luxor subscription plans. Please upgrade your plan.',
      reason:
        'Direct chat is only available on Premium and Luxor subscription plans. Please upgrade your plan.',
    };
  }
}
