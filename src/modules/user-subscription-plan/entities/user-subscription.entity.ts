import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export enum UserSubscriptionStatus {
  PENDING_PAYMENT = 'PENDING_PAYMENT',
  ACTIVE = 'ACTIVE',
  EXPIRED = 'EXPIRED',
  CANCELLED = 'CANCELLED',
  FAILED = 'FAILED',
}

export enum PaymentStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
  USER_DROPPED = 'USER_DROPPED',
}

@Entity('user_subscriptions')
@Index(['userId', 'status'])
export class UserSubscription {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 30 })
  userId: string; // e.g. VB123456

  @Column({ type: 'int' })
  planId: number;

  @Column({ length: 100 })
  planName: string;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: {
      to: (value: number) => value,
      from: (value: string | null) => (value !== null ? parseFloat(value) : 0),
    },
  })
  amountPaid: number;

  @Column({ unique: true, length: 100 })
  orderId: string; // Cashfree order_id

  @Column({ nullable: true, length: 255 })
  paymentSessionId: string; // Cashfree payment_session_id for mobile/web checkout

  @Column({ nullable: true, length: 100 })
  transactionId: string; // Cashfree cf_payment_id / reference ID

  @Column({
    type: 'enum',
    enum: PaymentStatus,
    default: PaymentStatus.PENDING,
  })
  paymentStatus: PaymentStatus;

  @Column({ nullable: true, length: 50 })
  paymentMethod: string; // e.g. UPI, Netbanking, Card

  @Column({
    type: 'enum',
    enum: UserSubscriptionStatus,
    default: UserSubscriptionStatus.PENDING_PAYMENT,
  })
  status: UserSubscriptionStatus;

  @Column({ type: 'datetime', nullable: true })
  startDate: Date;

  @Column({ type: 'datetime', nullable: true })
  expiryDate: Date;

  @Column({ type: 'int', default: 30 })
  durationDays: number;

  // ---------------- FEATURE ENTITLEMENTS & LIVE QUOTAS ---------------- //

  @Column({
    type: 'int',
    default: 0,
    comment: 'Total contact views granted. -1 means unlimited.',
  })
  contactViewsTotal: number;

  @Column({ type: 'int', default: 0, comment: 'Contact views used so far' })
  contactViewsUsed: number;

  @Column({
    type: 'int',
    default: 0,
    comment: 'Contact views remaining. -1 means unlimited.',
  })
  contactViewsRemaining: number;

  @Column({ default: false, comment: 'Whether real-time direct chat is enabled' })
  chatEnabled: boolean;

  @Column({
    type: 'int',
    default: -1,
    comment: 'Total direct chat messages allowed. -1 means unlimited.',
  })
  chatMessagesTotal: number;

  @Column({ type: 'int', default: 0, comment: 'Chat messages sent so far' })
  chatMessagesUsed: number;

  @Column({
    type: 'int',
    default: -1,
    comment: 'Chat messages remaining. -1 means unlimited.',
  })
  chatMessagesRemaining: number;

  @Column({
    type: 'int',
    default: 0,
    comment: 'Total horoscope matching reports granted. -1 means unlimited.',
  })
  horoscopeViewsTotal: number;

  @Column({ type: 'int', default: 0 })
  horoscopeViewsUsed: number;

  @Column({
    type: 'int',
    default: 0,
    comment: 'Horoscope matching reports remaining. -1 means unlimited.',
  })
  horoscopeViewsRemaining: number;

  @Column({ default: 10, comment: 'Max daily proposals/interests' })
  dailyInterestLimit: number;

  @Column({ default: false, comment: 'Can view profile visitors' })
  viewProfileVisitors: boolean;

  @Column({ default: false, comment: 'Priority search highlight & boost' })
  profileBoost: boolean;

  @Column({ default: false, comment: 'Dedicated relationship manager' })
  prioritySupport: boolean;

  @Column({ type: 'simple-json', nullable: true })
  planFeatures: string[];

  @Column({ type: 'simple-json', nullable: true, comment: 'Static feature configuration for this subscription' })
  featureConfig: Record<string, any>;

  @Column({ type: 'simple-json', nullable: true })
  rawPaymentResponse: any;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
