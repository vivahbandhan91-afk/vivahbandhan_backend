import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Vendor } from './vendor.entity';
import { User } from '../../user/entities/user.entity';

@Entity('vendor_ratings')
@Index(['vendorId', 'userId'], { unique: true })
@Index(['vendorId'])
@Index(['userId'])
export class VendorRating {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 30 })
  vendorId: string;

  @Column({ length: 20 })
  userId: string;

  @Column({
    type: 'decimal',
    precision: 2,
    scale: 1,
    transformer: {
      to: (value: number) => value,
      from: (value: string | null) => (value !== null ? parseFloat(value) : 0),
    },
  })
  rating: number; // 1.0 to 5.0

  @Column({ type: 'text', nullable: true })
  review: string;

  @ManyToOne(() => Vendor, (vendor) => vendor.ratings, {
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  })
  @JoinColumn({ name: 'vendorId', referencedColumnName: 'vendorId' })
  vendor: Vendor;

  @ManyToOne(() => User, {
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  })
  @JoinColumn({ name: 'userId', referencedColumnName: 'userId' })
  user: User;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
