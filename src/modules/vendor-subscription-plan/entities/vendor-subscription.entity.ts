import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export enum VendorSubscriptionStatus {
  PENDING_PAYMENT = 'PENDING_PAYMENT',
  ACTIVE = 'ACTIVE',
  EXPIRED = 'EXPIRED',
  CANCELLED = 'CANCELLED',
  FAILED = 'FAILED',
}

export enum VendorPaymentStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
  USER_DROPPED = 'USER_DROPPED',
}

@Entity('vendor_subscriptions')
@Index(['vendorId', 'status'])
export class VendorSubscription {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 30 })
  vendorId: string; // e.g. VBVEN123456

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

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: {
      to: (value: number | null) => value,
      from: (value: string | null) => (value !== null ? parseFloat(value) : null),
    },
  })
  originalPrice?: number;


  @Column({ unique: true, length: 100 })
  orderId: string; // Cashfree order_id

  @Column({ nullable: true, length: 255 })
  paymentSessionId: string; // Cashfree payment_session_id for mobile/web checkout

  @Column({ nullable: true, length: 100 })
  transactionId: string; // Cashfree cf_payment_id / reference ID

  @Column({
    type: 'varchar',
    length: 50,
    default: 'PENDING',
  })
  paymentStatus: string;

  @Column({ nullable: true, length: 50 })
  paymentMethod: string; // e.g. UPI, Netbanking, Card

  @Column({
    type: 'varchar',
    length: 50,
    default: 'PENDING_PAYMENT',
  })
  status: string;

  @Column({ type: 'datetime', nullable: true })
  startDate: Date;

  @Column({ type: 'datetime', nullable: true })
  expiryDate: Date;

  @Column({ type: 'int', default: 30 })
  durationDays: number;

  // ---------------- PRIME VENDOR FEATURE ENTITLEMENTS ---------------- //

  @Column({ default: false, comment: 'Verified Tag on website' })
  verifiedTag: boolean;

  @Column({ default: false, comment: 'Elevated profile visibility for enhanced customer responses' })
  elevatedVisibility: boolean;

  @Column({ default: false, comment: 'Receive enquiries directly from customers' })
  receiveDirectEnquiries: boolean;

  @Column({ default: false, comment: 'Offers and Ads promotion' })
  offersAndAds: boolean;

  @Column({ type: 'simple-json', nullable: true })
  planFeatures: string[];

  @Column({ type: 'simple-json', nullable: true })
  rawPaymentResponse: any;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
