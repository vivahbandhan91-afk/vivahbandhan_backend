import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export enum GeneralEnquiryStatus {
  PENDING = 'PENDING',
  CONTACTED = 'CONTACTED',
  RESOLVED = 'RESOLVED',
  CLOSED = 'CLOSED',
}

@Entity('general_enquiries')
@Index(['status'])
@Index(['createdAt'])
@Index(['phone'])
@Index(['email'])
export class GeneralEnquiry {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, length: 50 })
  enquiryId: string; // e.g. GEN123456

  @Column({ length: 100 })
  name: string;

  @Column({ nullable: true, length: 50 })
  role?: string;

  @Column({ length: 20 })
  phone: string;

  @Column({ nullable: true, length: 150 })
  email?: string;

  @Column({ type: 'text' })
  message: string;

  @Column({
    type: 'enum',
    enum: GeneralEnquiryStatus,
    default: GeneralEnquiryStatus.PENDING,
  })
  status: GeneralEnquiryStatus;

  @Column({ type: 'text', nullable: true })
  adminNotes?: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
