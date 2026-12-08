import {
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  NotificationType,
  UserNotification,
} from './entities/user-notification.entity';
import { QueryNotificationDto } from './dto/query-notification.dto';

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  actorUserId?: string;
  referenceId?: string;
  redirectUrl?: string;
}

type SocketEmitter = (userId: string, payload: any) => void;

@Injectable()
export class NotificationService implements OnModuleInit {
  private readonly logger = new Logger(NotificationService.name);
  private socketEmitter: SocketEmitter | null = null;

  constructor(
    @InjectRepository(UserNotification)
    private readonly notificationRepository: Repository<UserNotification>,
    private readonly dataSource: DataSource,
  ) {}

  async onModuleInit() {
    await this.ensureTableExists();
  }

  /**
   * Auto-creates user_notifications table when DB_SYNCHRONIZE=false
   */
  private async ensureTableExists(): Promise<void> {
    try {
      await this.dataSource.query(`
        CREATE TABLE IF NOT EXISTS user_notifications (
          id INT AUTO_INCREMENT PRIMARY KEY,
          userId VARCHAR(30) NOT NULL,
          type ENUM(
            'INTEREST_RECEIVED',
            'INTEREST_ACCEPTED',
            'NEW_MESSAGE',
            'PROFILE_STATUS_UPDATED',
            'LOAN_STATUS_UPDATED'
          ) NOT NULL,
          title VARCHAR(150) NOT NULL,
          message TEXT NOT NULL,
          actorUserId VARCHAR(30) NULL,
          referenceId VARCHAR(100) NULL,
          redirectUrl VARCHAR(255) NULL,
          isRead TINYINT(1) NOT NULL DEFAULT 0,
          createdAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
          INDEX idx_notif_user (userId),
          INDEX idx_notif_user_read (userId, isRead),
          INDEX idx_notif_user_created (userId, createdAt)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      this.logger.log('user_notifications table verified/created successfully.');
    } catch (err: any) {
      this.logger.warn(`Auto-healing user_notifications notice: ${err.message}`);
    }
  }

  /**
   * Allows ChatGateway to register a real-time Socket.IO emitter without circular module imports.
   */
  registerSocketEmitter(emitter: SocketEmitter): void {
    this.socketEmitter = emitter;
  }

  /**
   * Create and persist a user notification, then emit over Socket.IO if user is online.
   * Never throws so primary business flows remain uninterrupted.
   */
  async createNotification(
    input: CreateNotificationInput,
  ): Promise<UserNotification | null> {
    if (!input.userId) return null;

    try {
      const entity = this.notificationRepository.create({
        userId: input.userId,
        type: input.type,
        title: input.title,
        message: input.message,
        actorUserId: input.actorUserId || null,
        referenceId: input.referenceId || null,
        redirectUrl: input.redirectUrl || null,
        isRead: false,
      });

      const saved = await this.notificationRepository.save(entity);

      if (this.socketEmitter) {
        try {
          this.socketEmitter(input.userId, saved);
        } catch (emitErr: any) {
          this.logger.warn(
            `Socket emit failed for notification ${saved.id}: ${emitErr.message}`,
          );
        }
      }

      return saved;
    } catch (err: any) {
      this.logger.warn(
        `Failed to create notification [${input.type}] for ${input.userId}: ${err.message}`,
      );
      return null;
    }
  }

  /**
   * Get paginated notifications for logged-in user along with unreadCount.
   */
  async getUserNotifications(userId: string, query: QueryNotificationDto) {
    const page = query.page && query.page > 0 ? Number(query.page) : 1;
    const limit = query.limit && query.limit > 0 ? Number(query.limit) : 20;
    const skip = (page - 1) * limit;

    const qb = this.notificationRepository
      .createQueryBuilder('n')
      .where('n.userId = :userId', { userId });

    if (query.type) {
      qb.andWhere('n.type = :type', { type: query.type });
    }

    if (query.unreadOnly) {
      qb.andWhere('n.isRead = false');
    }

    qb.orderBy('n.createdAt', 'DESC').skip(skip).take(limit);

    const [[notifications, total], unreadCount] = await Promise.all([
      qb.getManyAndCount(),
      this.notificationRepository.count({ where: { userId, isRead: false } }),
    ]);

    return {
      message: 'Notifications retrieved successfully',
      unreadCount,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      data: notifications,
    };
  }

  /**
   * Get unread notification badge count for logged-in user.
   */
  async getUnreadCount(userId: string) {
    const unreadCount = await this.notificationRepository.count({
      where: { userId, isRead: false },
    });

    return {
      message: 'Unread notification count retrieved successfully',
      data: { unreadCount },
    };
  }

  /**
   * Mark a single notification as read (deletes it immediately upon read).
   */
  async markAsRead(userId: string, id: number) {
    const notification = await this.notificationRepository.findOne({
      where: { id, userId },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    await this.notificationRepository.delete({ id, userId });

    return {
      message: 'Notification marked as read and cleared',
      data: { id },
    };
  }

  /**
   * Mark all notifications for logged-in user as read (deletes all immediately).
   */
  async markAllAsRead(userId: string) {
    const result = await this.notificationRepository.delete({ userId });

    return {
      message: 'All notifications marked as read and cleared',
      data: { clearedCount: result.affected || 0 },
    };
  }
}
