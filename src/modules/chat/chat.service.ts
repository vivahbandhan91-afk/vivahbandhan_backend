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
   * Send a direct 1-to-1 message with quota validation
   * (5 free trial messages for unsubscribed users, unlimited/plan limits for subscribed users)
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

    // Check user-to-user block
    try {
      const blockedRows = await this.userRepository.manager.query(
        'SELECT id FROM user_blocks WHERE (blockerUserId = ? AND blockedUserId = ?) OR (blockerUserId = ? AND blockedUserId = ?) LIMIT 1',
        [senderUserId, toUserId, toUserId, senderUserId],
      );
      if (blockedRows && blockedRows.length > 0) {
        throw new ForbiddenException(
          'You cannot send a message because one of you has blocked the other.',
        );
      }
    } catch (err: any) {
      if (err instanceof ForbiddenException) throw err;
    }

    // 2. Validate chat quota (5 free messages trial for free users, unlimited for paid subscribers)
    const quota = await this.getChatQuota(senderUserId);

    if (!quota.allowed && !quota.canChat) {
      throw new ForbiddenException(
        quota.reason ||
          'Message limit exceeded. Please subscribe to a Premium or Luxor plan to continue chatting.',
      );
    }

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

    // Free / Base plan user: check 5 free messages trial
    const sentCount = await this.chatMessageRepository.count({
      where: { senderUserId: userId },
    });

    const FREE_LIMIT = 5;
    const remaining = Math.max(0, FREE_LIMIT - sentCount);
    const hasRemaining = remaining > 0;

    return {
      allowed: hasRemaining,
      canChat: hasRemaining,
      isSubscribed: false,
      planName: hasRemaining ? 'Free Trial (5 Messages)' : 'Base Plan',
      isUnlimited: false,
      total: FREE_LIMIT,
      used: sentCount,
      remaining,
      message: hasRemaining
        ? `You have ${remaining} free trial message${remaining === 1 ? '' : 's'} remaining.`
        : 'You have exhausted your 5 free trial messages. Please upgrade to a Premium or Luxor subscription plan to continue chatting.',
      reason: hasRemaining
        ? undefined
        : 'You have exhausted your 5 free trial messages. Please upgrade to a Premium or Luxor subscription plan to continue chatting.',
    };
  }
}
