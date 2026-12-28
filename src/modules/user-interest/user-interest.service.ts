import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThanOrEqual, In, DataSource, Not } from 'typeorm';
import { UserInterest } from './entities/user-interest.entity';
import { InterestStatus } from './enums/interest-status.enum';
import { SendInterestDto } from './dto/send-interest.dto';
import { QueryInterestDto, InterestStatusQuery } from './dto/query-interest.dto';
import { User } from '../user/entities/user.entity';
import {
  UserSubscription,
  UserSubscriptionStatus,
} from '../user-subscription-plan/entities/user-subscription.entity';
import { NotificationService } from '../notification/notification.service';
import { NotificationType } from '../notification/entities/user-notification.entity';

@Injectable()
export class UserInterestService implements OnModuleInit {
  private readonly logger = new Logger(UserInterestService.name);

  // Default Basic 0 (Free Tier) monthly & daily quota (150/month, 5/day)
  private readonly FREE_TIER_MONTHLY_LIMIT = 150;
  private readonly FREE_TIER_DAILY_LIMIT = 5;

  constructor(
    @InjectRepository(UserInterest)
    private readonly interestRepository: Repository<UserInterest>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(UserSubscription)
    private readonly subscriptionRepository: Repository<UserSubscription>,
    private readonly dataSource: DataSource,
    private readonly notificationService: NotificationService,
  ) {}

  private async getUserDisplayName(userId: string): Promise<string> {
    const user = await this.userRepository.findOne({
      where: { userId },
      select: ['userId', 'first_name', 'last_name'],
    });
    if (!user) return userId;
    return `${user.first_name || ''} ${user.last_name || ''}`.trim() || userId;
  }

  /**
   * Automatically ensure `user_interests` table exists on startup
   */
  async onModuleInit() {
    try {
      await this.dataSource.query(`
        CREATE TABLE IF NOT EXISTS \`user_interests\` (
          \`id\` INT NOT NULL AUTO_INCREMENT,
          \`senderUserId\` VARCHAR(30) NOT NULL,
          \`receiverUserId\` VARCHAR(30) NOT NULL,
          \`status\` ENUM('PENDING', 'ACCEPTED', 'DENIED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
          \`message\` VARCHAR(500) NULL,
          \`respondedAt\` DATETIME NULL,
          \`createdAt\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
          \`updatedAt\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
          PRIMARY KEY (\`id\`),
          INDEX \`IDX_user_interests_sender\` (\`senderUserId\`),
          INDEX \`IDX_user_interests_receiver\` (\`receiverUserId\`),
          INDEX \`IDX_user_interests_sender_receiver\` (\`senderUserId\`, \`receiverUserId\`),
          INDEX \`IDX_user_interests_receiver_status\` (\`receiverUserId\`, \`status\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      this.logger.log('Verified user_interests table structure successfully');
    } catch (err) {
      this.logger.warn(`Could not verify user_interests table: ${err.message}`);
    }
  }

  /**
   * Helper: Get start of current calendar month (UTC/Server time)
   */
  private getStartOfCurrentMonth(): Date {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
  }

  /**
   * Helper: Get start of today (00:00:00)
   */
  private getStartOfToday(): Date {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  }

  /**
   * Helper: Calculate user's active subscription interest quota & usage dynamically
   */
  async calculateUserQuota(userId: string) {
    const sub = await this.subscriptionRepository.findOne({
      where: {
        userId,
        status: UserSubscriptionStatus.ACTIVE,
      },
      order: { createdAt: 'DESC' },
    });

    const isPaidActive =
      sub && (!sub.expiryDate || new Date() <= new Date(sub.expiryDate));

    if (isPaidActive) {
      const isUnlimited = sub.dailyInterestLimit === -1;
      const featuresText = Array.isArray(sub.planFeatures)
        ? sub.planFeatures.join(' ').toLowerCase()
        : '';
      const isDaily =
        featuresText.includes('daily') ||
        featuresText.includes('per day') ||
        featuresText.includes('/ day');

      const subStartTime = Math.min(
        new Date(sub.createdAt || Date.now()).getTime(),
        new Date(sub.startDate || Date.now()).getTime(),
      );
      // 24 hour buffer backwards to eliminate any timezone / UTC vs local server storage offsets
      const subStartDateWithBuffer = new Date(subStartTime - 24 * 60 * 60 * 1000);

      const startDate = isDaily ? this.getStartOfToday() : subStartDateWithBuffer;

      const sentCount = await this.interestRepository.count({
        where: {
          senderUserId: userId,
          createdAt: MoreThanOrEqual(startDate),
          status: Not(InterestStatus.CANCELLED),
        },
      });

      const totalAllowed = sub.dailyInterestLimit;
      const remaining = isUnlimited ? -1 : Math.max(0, totalAllowed - sentCount);

      return {
        isPaid: true,
        planName: sub.planName,
        period: isDaily ? 'Daily' : 'Monthly / Plan Duration',
        totalAllowed,
        used: sentCount,
        remaining: isUnlimited ? 'Unlimited' : remaining,
        isUnlimited,
        canSend: isUnlimited || remaining > 0,
      };
    }

    // Default Basic 0 Free Plan (150/month, 5/day)
    const startOfMonth = this.getStartOfCurrentMonth();
    const startOfToday = this.getStartOfToday();

    const [sentCount, sentTodayCount] = await Promise.all([
      this.interestRepository.count({
        where: {
          senderUserId: userId,
          createdAt: MoreThanOrEqual(startOfMonth),
          status: Not(InterestStatus.CANCELLED),
        },
      }),
      this.interestRepository.count({
        where: {
          senderUserId: userId,
          createdAt: MoreThanOrEqual(startOfToday),
          status: Not(InterestStatus.CANCELLED),
        },
      }),
    ]);

    const totalAllowed = this.FREE_TIER_MONTHLY_LIMIT;
    const remaining = Math.max(0, totalAllowed - sentCount);
    const dailyRemaining = Math.max(0, this.FREE_TIER_DAILY_LIMIT - sentTodayCount);

    return {
      isPaid: false,
      planName: 'Basic Free Tier (0 Plan)',
      period: 'Monthly',
      totalAllowed,
      used: sentCount,
      remaining,
      dailyLimit: this.FREE_TIER_DAILY_LIMIT,
      dailyUsed: sentTodayCount,
      dailyRemaining,
      isUnlimited: false,
      canSend: remaining > 0 && dailyRemaining > 0,
    };
  }

  /**
   * 1. Send / Express Interest to another user
   */
  async sendInterest(senderUserId: string, dto: SendInterestDto) {
    const receiverUserId = dto.receiverUserId.trim();

    if (senderUserId === receiverUserId) {
      throw new BadRequestException('You cannot send an interest to yourself');
    }

    // 1. Verify target user exists
    const receiver = await this.userRepository.findOne({
      where: { userId: receiverUserId },
    });

    if (!receiver) {
      throw new NotFoundException(`User with ID '${receiverUserId}' not found`);
    }

    // Check user-to-user block
    try {
      const blockedRows = await this.dataSource.query(
        'SELECT id FROM user_blocks WHERE (blockerUserId = ? AND blockedUserId = ?) OR (blockerUserId = ? AND blockedUserId = ?) LIMIT 1',
        [senderUserId, receiverUserId, receiverUserId, senderUserId],
      );
      if (blockedRows && blockedRows.length > 0) {
        throw new ForbiddenException(
          'You cannot send an interest because one of you has blocked the other.',
        );
      }
    } catch (err: any) {
      if (err instanceof ForbiddenException) throw err;
    }

    // 2. Check existing interest status between these users
    const existing = await this.interestRepository.findOne({
      where: {
        senderUserId,
        receiverUserId,
      },
      order: { createdAt: 'DESC' },
    });

    if (existing) {
      if (existing.status === InterestStatus.PENDING) {
        throw new ConflictException(
          'You have already sent an interest to this user which is pending response',
        );
      }
      if (existing.status === InterestStatus.ACCEPTED) {
        throw new ConflictException(
          'Interest has already been accepted between you and this user',
        );
      }
      if (existing.status === InterestStatus.DENIED) {
        throw new BadRequestException(
          'Your previous interest was declined by this user',
        );
      }
    }

    // Also check if receiver already sent an interest to sender
    const reverseInterest = await this.interestRepository.findOne({
      where: {
        senderUserId: receiverUserId,
        receiverUserId: senderUserId,
        status: InterestStatus.PENDING,
      },
    });

    if (reverseInterest) {
      // Auto-accept if target user already sent a pending interest
      reverseInterest.status = InterestStatus.ACCEPTED;
      reverseInterest.respondedAt = new Date();
      await this.interestRepository.save(reverseInterest);

      const senderName = await this.getUserDisplayName(senderUserId);
      await this.notificationService.createNotification({
        userId: receiverUserId,
        type: NotificationType.INTEREST_ACCEPTED,
        title: 'Interest Accepted!',
        message: `${senderName} accepted your interest request! You are now connected.`,
        actorUserId: senderUserId,
        referenceId: `interest_accept_${reverseInterest.id}`,
        redirectUrl: '/interests/sent',
      });

      return {
        message: 'This user had already sent you an interest! It is now accepted and you are connected.',
        isMutualMatch: true,
        interest: reverseInterest,
      };
    }

    // 3. Check Subscription Plan Quota
    const quota = await this.calculateUserQuota(senderUserId);

    if (!quota.canSend) {
      if (quota.isPaid) {
        throw new ForbiddenException(
          `You have reached your limit of ${quota.totalAllowed} interests for your current ${quota.planName} plan. Please upgrade your subscription to send more.`,
        );
      } else {
        throw new ForbiddenException(
          `You have exhausted your free Basic Plan limit of ${this.FREE_TIER_MONTHLY_LIMIT} interests for this month. Please purchase a subscription plan to send more interests.`,
        );
      }
    }

    // 4. Save new or reactivate cancelled interest
    let interest: UserInterest;
    if (existing && existing.status === InterestStatus.CANCELLED) {
      existing.status = InterestStatus.PENDING;
      existing.message = dto.message;
      existing.respondedAt = null;
      interest = await this.interestRepository.save(existing);
    } else {
      interest = this.interestRepository.create({
        senderUserId,
        receiverUserId,
        message: dto.message,
        status: InterestStatus.PENDING,
      });
      interest = await this.interestRepository.save(interest);
    }

    this.logger.log(
      `[INTEREST SENT] From: ${senderUserId} -> To: ${receiverUserId} | Plan: ${quota.planName}`,
    );

    const senderName = await this.getUserDisplayName(senderUserId);
    await this.notificationService.createNotification({
      userId: receiverUserId,
      type: NotificationType.INTEREST_RECEIVED,
      title: 'New Interest Received',
      message: `${senderName} sent you an interest request.`,
      actorUserId: senderUserId,
      referenceId: `interest_${interest.id}`,
      redirectUrl: '/interests/received',
    });

    const updatedQuota = await this.calculateUserQuota(senderUserId);

    return {
      message: 'Interest sent successfully',
      interest,
      quota: {
        planName: updatedQuota.planName,
        remaining: updatedQuota.remaining,
        isUnlimited: updatedQuota.isUnlimited,
      },
    };
  }

  /**
   * 2. Accept an incoming Interest
   */
  async acceptInterest(receiverUserId: string, interestId: number) {
    const interest = await this.interestRepository.findOne({
      where: { id: interestId },
    });

    if (!interest) {
      throw new NotFoundException(`Interest #${interestId} not found`);
    }

    if (interest.receiverUserId !== receiverUserId) {
      throw new ForbiddenException(
        'You are not authorized to accept this interest request',
      );
    }

    if (interest.status !== InterestStatus.PENDING) {
      throw new BadRequestException(
        `Only pending interests can be accepted. Current status is ${interest.status}`,
      );
    }

    interest.status = InterestStatus.ACCEPTED;
    interest.respondedAt = new Date();
    await this.interestRepository.save(interest);

    this.logger.log(
      `[INTEREST ACCEPTED] ID: ${interestId} | Sender: ${interest.senderUserId} | Receiver: ${receiverUserId}`,
    );

    const receiverName = await this.getUserDisplayName(receiverUserId);
    await this.notificationService.createNotification({
      userId: interest.senderUserId,
      type: NotificationType.INTEREST_ACCEPTED,
      title: 'Interest Accepted!',
      message: `${receiverName} accepted your interest request.`,
      actorUserId: receiverUserId,
      referenceId: `interest_accept_${interest.id}`,
      redirectUrl: '/interests/sent',
    });

    return {
      message: 'Interest accepted successfully! You are now connected.',
      interest,
    };
  }

  /**
   * 3. Deny / Decline an incoming Interest
   */
  async denyInterest(receiverUserId: string, interestId: number) {
    const interest = await this.interestRepository.findOne({
      where: { id: interestId },
    });

    if (!interest) {
      throw new NotFoundException(`Interest #${interestId} not found`);
    }

    if (interest.receiverUserId !== receiverUserId) {
      throw new ForbiddenException(
        'You are not authorized to decline this interest request',
      );
    }

    if (interest.status !== InterestStatus.PENDING) {
      throw new BadRequestException(
        `Only pending interests can be declined. Current status is ${interest.status}`,
      );
    }

    interest.status = InterestStatus.DENIED;
    interest.respondedAt = new Date();
    await this.interestRepository.save(interest);

    this.logger.log(
      `[INTEREST DENIED] ID: ${interestId} | Sender: ${interest.senderUserId} | Receiver: ${receiverUserId}`,
    );

    return {
      message: 'Interest declined successfully',
      interest,
    };
  }

  /**
   * 4. Cancel a pending Interest sent by current user
   */
  async cancelInterest(senderUserId: string, interestId: number) {
    const interest = await this.interestRepository.findOne({
      where: { id: interestId },
    });

    if (!interest) {
      throw new NotFoundException(`Interest #${interestId} not found`);
    }

    if (interest.senderUserId !== senderUserId) {
      throw new ForbiddenException(
        'You are not authorized to cancel this interest',
      );
    }

    if (interest.status !== InterestStatus.PENDING) {
      throw new BadRequestException(
        `Only pending interests can be cancelled. Current status is ${interest.status}`,
      );
    }

    interest.status = InterestStatus.CANCELLED;
    interest.respondedAt = new Date();
    await this.interestRepository.save(interest);

    this.logger.log(
      `[INTEREST CANCELLED] ID: ${interestId} by Sender: ${senderUserId}`,
    );

    const updatedQuota = await this.calculateUserQuota(senderUserId);

    return {
      message: 'Interest cancelled successfully and limit restored',
      interest,
      quota: {
        planName: updatedQuota.planName,
        totalAllowed: updatedQuota.totalAllowed,
        used: updatedQuota.used,
        remaining: updatedQuota.remaining,
        isUnlimited: updatedQuota.isUnlimited,
      },
    };
  }

  /**
   * 5. Get list of Received Interests (with sender profile preview)
   */
  async getReceivedInterests(receiverUserId: string, query: QueryInterestDto) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(50, Math.max(1, query.limit || 10));
    const skip = (page - 1) * limit;

    const qb = this.interestRepository
      .createQueryBuilder('interest')
      .where('interest.receiverUserId = :receiverUserId', { receiverUserId });

    if (query.status && query.status !== InterestStatusQuery.ALL) {
      qb.andWhere('interest.status = :status', { status: query.status });
    }

    qb.orderBy('interest.createdAt', 'DESC').skip(skip).take(limit);

    const [items, total] = await qb.getManyAndCount();

    // Populate sender user profile cards
    const senderUserIds = Array.from(new Set(items.map((i) => i.senderUserId)));
    const senderUsers =
      senderUserIds.length > 0
        ? await this.userRepository.find({
            where: { userId: In(senderUserIds) },
          })
        : [];

    const senderMap = new Map<string, any>();
    senderUsers.forEach((u) => {
      senderMap.set(u.userId, {
        userId: u.userId,
        name: `${u.first_name || ''} ${u.last_name || ''}`.trim(),
        profilePhoto: u.profilePhoto || null,
        age: u.age || null,
        gender: u.gender || null,
        city: u.city || null,
        profession: u.profession || null,
        religion: u.religion || null,
        caste: u.caste || null,
        maritalStatus: u.maritalStatus || null,
        height: u.height || null,
      });
    });

    const populatedItems = items.map((interest) => ({
      ...interest,
      sender: senderMap.get(interest.senderUserId) || {
        userId: interest.senderUserId,
        name: 'User',
      },
    }));

    return {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      items: populatedItems,
    };
  }

  /**
   * 6. Get list of Sent Interests (with receiver profile preview)
   */
  async getSentInterests(senderUserId: string, query: QueryInterestDto) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(50, Math.max(1, query.limit || 10));
    const skip = (page - 1) * limit;

    const qb = this.interestRepository
      .createQueryBuilder('interest')
      .where('interest.senderUserId = :senderUserId', { senderUserId });

    if (query.status && query.status !== InterestStatusQuery.ALL) {
      qb.andWhere('interest.status = :status', { status: query.status });
    }

    qb.orderBy('interest.createdAt', 'DESC').skip(skip).take(limit);

    const [items, total] = await qb.getManyAndCount();

    // Populate receiver user profile cards
    const receiverUserIds = Array.from(new Set(items.map((i) => i.receiverUserId)));
    const receiverUsers =
      receiverUserIds.length > 0
        ? await this.userRepository.find({
            where: { userId: In(receiverUserIds) },
          })
        : [];

    const receiverMap = new Map<string, any>();
    receiverUsers.forEach((u) => {
      receiverMap.set(u.userId, {
        userId: u.userId,
        name: `${u.first_name || ''} ${u.last_name || ''}`.trim(),
        profilePhoto: u.profilePhoto || null,
        age: u.age || null,
        gender: u.gender || null,
        city: u.city || null,
        profession: u.profession || null,
        religion: u.religion || null,
        caste: u.caste || null,
        maritalStatus: u.maritalStatus || null,
        height: u.height || null,
      });
    });

    const populatedItems = items.map((interest) => ({
      ...interest,
      receiver: receiverMap.get(interest.receiverUserId) || {
        userId: interest.receiverUserId,
        name: 'User',
      },
    }));

    return {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      items: populatedItems,
    };
  }

  /**
   * 7. Check connection / interest status between logged-in user and a target user
   */
  async getInterestStatusWithUser(currentUserId: string, targetUserId: string) {
    if (currentUserId === targetUserId) {
      return {
        hasInterest: false,
        direction: 'SELF',
        status: 'NONE',
      };
    }

    // Check interest sent by me
    const sent = await this.interestRepository.findOne({
      where: { senderUserId: currentUserId, receiverUserId: targetUserId },
      order: { createdAt: 'DESC' },
    });

    if (sent) {
      return {
        hasInterest: true,
        direction: 'SENT',
        status: sent.status,
        interestId: sent.id,
        createdAt: sent.createdAt,
        respondedAt: sent.respondedAt || null,
        message: sent.message || null,
      };
    }

    // Check interest received by me
    const received = await this.interestRepository.findOne({
      where: { senderUserId: targetUserId, receiverUserId: currentUserId },
      order: { createdAt: 'DESC' },
    });

    if (received) {
      return {
        hasInterest: true,
        direction: 'RECEIVED',
        status: received.status,
        interestId: received.id,
        createdAt: received.createdAt,
        respondedAt: received.respondedAt || null,
        message: received.message || null,
      };
    }

    return {
      hasInterest: false,
      direction: 'NONE',
      status: 'NONE',
    };
  }

  /**
   * 8. Get user's current interest quota and usage
   */
  async getMyInterestQuota(userId: string) {
    return this.calculateUserQuota(userId);
  }
}
