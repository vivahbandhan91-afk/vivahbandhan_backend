import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

export enum NotificationType {
  INTEREST_RECEIVED = 'INTEREST_RECEIVED',
  INTEREST_ACCEPTED = 'INTEREST_ACCEPTED',
  NEW_MESSAGE = 'NEW_MESSAGE',
  PROFILE_STATUS_UPDATED = 'PROFILE_STATUS_UPDATED',
  LOAN_STATUS_UPDATED = 'LOAN_STATUS_UPDATED',
}

@Entity('user_notifications')
@Index(['userId', 'isRead'])
@Index(['userId', 'createdAt'])
export class UserNotification {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ length: 30 })
  userId: string; // Recipient userId (e.g. VB123456)

  @Column({
    type: 'enum',
    enum: NotificationType,
  })
  type: NotificationType;

  @Column({ length: 150 })
  title: string;

  @Column({ type: 'text' })
  message: string;

  @Column({ nullable: true, length: 30 })
  actorUserId?: string; // Triggering userId (for interests / chat), null for admin actions

  @Column({ nullable: true, length: 100 })
  referenceId?: string; // e.g. interest_12, chat_45, loan_LON123_Assigned

  @Column({ nullable: true, length: 255 })
  redirectUrl?: string; // Frontend navigation path

  @Column({ default: false })
  isRead: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
