import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export enum VendorEnquiryStatus {
  PENDING = 'PENDING',
  VIEWED = 'VIEWED',
  CONTACTED = 'CONTACTED',
  CONVERTED = 'CONVERTED',
  CLOSED = 'CLOSED',
  ARCHIVED = 'ARCHIVED',
}

@Entity('vendor_enquiries')
@Index(['vendorId', 'status'])
@Index(['vendorId', 'createdAt'])
export class VendorEnquiry {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, length: 50 })
  enquiryId: string; // e.g. VEN_ENQ_1728389123000

  @Index()
  @Column({ length: 30 })
  vendorId: string; // Target vendor ID (e.g. VBVEN123456)

  @Column({ nullable: true, length: 30 })
  userId?: string; // Matrimonial user ID if logged in (e.g. VB123456)

  @Column({ length: 100 })
  fullName: string; // Customer Full Name

  @Index()
  @Column({ length: 20 })
  mobileNumber: string; // Customer Mobile Number (e.g. +91 9876543210)

  @Column({ nullable: true, length: 150 })
  email?: string;

  @Column({ length: 50 })
  eventDate: string; // Date for purchase / event (e.g. "25-11-2026" or "2026-11-25")

  @Column({ type: 'text', nullable: true })
  message?: string; // Message / Special Requirements

  @Column({
    type: 'enum',
    enum: VendorEnquiryStatus,
    default: VendorEnquiryStatus.PENDING,
  })
  status: VendorEnquiryStatus;

  @Column({ default: false })
  isDirectDelivered: boolean; // True if vendor had Prime Plan when enquiry arrived

  @Column({ type: 'text', nullable: true })
  vendorNotes?: string; // Internal notes added by vendor

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
