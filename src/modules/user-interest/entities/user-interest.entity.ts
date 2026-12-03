import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { InterestStatus } from '../enums/interest-status.enum';

@Entity('user_interests')
@Index(['senderUserId'])
@Index(['receiverUserId'])
@Index(['senderUserId', 'receiverUserId'])
@Index(['receiverUserId', 'status'])
export class UserInterest {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 30 })
  senderUserId: string; // e.g. VB123456

  @Column({ length: 30 })
  receiverUserId: string; // e.g. VB654321

  @Column({
    type: 'enum',
    enum: InterestStatus,
    default: InterestStatus.PENDING,
  })
  status: InterestStatus;

  @Column({ type: 'varchar', length: 500, nullable: true })
  message?: string;

  @Column({ type: 'datetime', nullable: true })
  respondedAt?: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
