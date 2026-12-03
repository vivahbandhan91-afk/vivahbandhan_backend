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
import { Vendor } from '../../vendor/entities/vendor.entity';

@Entity('venue_booking_schedules')
@Index(['vendorId'])
@Index(['vendorId', 'date'])
export class VenueBookingSchedule {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 30 })
  vendorId: string; // e.g. VBVEN123456

  @Column({ type: 'date' })
  date: string; // Format: YYYY-MM-DD

  @Column({ type: 'text', nullable: true })
  note: string; // Custom note / event details / reminder

  @ManyToOne(() => Vendor, {
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  })
  @JoinColumn({ name: 'vendorId', referencedColumnName: 'vendorId' })
  vendor: Vendor;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
