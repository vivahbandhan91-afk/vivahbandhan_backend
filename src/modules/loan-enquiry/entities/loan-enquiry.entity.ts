import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { Exclude } from 'class-transformer';

export enum LoanGender {
  MALE = 'Male',
  FEMALE = 'Female',
  OTHER = 'Other',
}

export enum LoanEmploymentType {
  SALARIED = 'Salaried',
  SELF_EMPLOYED = 'Self Employed',
  BUSINESS = 'Business',
  PROFESSIONAL = 'Professional',
  OTHER = 'Other',
}

export enum LoanStatus {
  NEW = 'New',
  ASSIGNED = 'Assigned',
  COMPLETED = 'Completed',
}

@Entity('loan_enquiries')
export class LoanEnquiry {
  @PrimaryGeneratedColumn()
  @Exclude({ toPlainOnly: true })
  id: number;

  @Column({ unique: true, length: 50 })
  loanId: string; // e.g. LON123456

  @Index()
  @Column({ nullable: true, length: 30 })
  userId?: string;

  @Column({ length: 50 })
  fullName: string;

  @Column({
    type: 'enum',
    enum: LoanGender,
    nullable: true,
  })
  gender?: LoanGender;

  @Index()
  @Column({ length: 15 })
  phone: string;

  @Column({ length: 100, nullable: true })
  email?: string;

  @Column({ type: 'text' })
  residentialAddress: string;

  @Column({ length: 100 })
  city: string;

  @Column({ length: 100 })
  state: string;

  @Column({ length: 10 })
  pincode: string;

  @Column({
    type: 'enum',
    enum: LoanEmploymentType,
  })
  employmentType: LoanEmploymentType;

  @Column({ length: 100 })
  selectedBank: string;

  @Column({ type: 'text', nullable: true })
  reasonForLoan?: string;

  @Column({ length: 255 })
  aadhaarNumber: string;

  @Index()
  @Column({
    type: 'enum',
    enum: LoanStatus,
    default: LoanStatus.NEW,
  })
  status: LoanStatus;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
