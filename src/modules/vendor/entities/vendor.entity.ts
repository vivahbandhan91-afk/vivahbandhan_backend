import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  OneToMany,
} from 'typeorm';
import { Exclude } from 'class-transformer';
import { VendorBusinessType } from '../../../common/enums/vendor-business-type.enum';
import { VendorStatus } from '../../../common/enums/vendor-status.enum';
import { VendorRating } from './vendor-rating.entity';

@Entity('vendors')
@Index(['phone', 'business_type'], { unique: true })
@Index(['business_type', 'city'])
@Index(['name'])
export class Vendor {
  @PrimaryColumn({ length: 30 })
  vendorId: string; // e.g. VBVEN123456

  @Column({ length: 100 })
  name: string;

  @Column({ length: 20 })
  phone: string;

  @Column({
    type: 'enum',
    enum: VendorBusinessType,
  })
  business_type: VendorBusinessType;

  @Column()
  @Exclude({ toPlainOnly: true })
  password: string;

  @Column({ nullable: true, length: 150 })
  businessName: string;

  @Column({ nullable: true, length: 150 })
  email: string;

  @Column({ nullable: true, length: 100 })
  city: string;

  @Column({ nullable: true, length: 100 })
  state: string;

  @Column({ type: 'text', nullable: true })
  address: string;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 7,
    nullable: true,
    transformer: {
      to: (value: number | null) => value,
      from: (value: string | null) => (value !== null ? parseFloat(value) : null),
    },
  })
  latitude: number | null;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 7,
    nullable: true,
    transformer: {
      to: (value: number | null) => value,
      from: (value: string | null) => (value !== null ? parseFloat(value) : null),
    },
  })
  longitude: number | null;

  @Column({
    type: 'decimal',
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: {
      to: (value: number | null) => value,
      from: (value: string | null) => (value !== null ? parseFloat(value) : null),
    },
  })
  price: number;

  @Column({
    type: 'decimal',
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: {
      to: (value: number | null) => value,
      from: (value: string | null) => (value !== null ? parseFloat(value) : null),
    },
  })
  offerPrice: number | null;

  @Column({
    type: 'decimal',
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: {
      to: (value: number | null) => value,
      from: (value: string | null) => (value !== null ? parseFloat(value) : null),
    },
  })
  discountPercentage: number;

  @Column({ type: 'int', nullable: true })
  venueCapacity: number;

  @Column({ nullable: true, length: 100 })
  acConfiguration: string;

  @Column({ nullable: true, length: 20 })
  cateringFoodType: string | null;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'simple-json', nullable: true })
  amenities: string[];

  @Column({ type: 'simple-json', nullable: true })
  specialFeatures: string[];

  @Column({ nullable: true, length: 255 })
  idVerificationDocument: string;

  @Column({ nullable: true, length: 255 })
  profileImage: string;

  @Column({ type: 'simple-json', nullable: true })
  galleryImages: string[];

  @Column({
    type: 'enum',
    enum: VendorStatus,
    default: VendorStatus.PENDING,
  })
  status: VendorStatus;

  @Column({ default: true })
  isActive: boolean;

  @Column({ nullable: true, length: 10 })
  @Exclude({ toPlainOnly: true })
  loginNonce: string;

  @Column({ type: 'datetime', nullable: true })
  @Exclude({ toPlainOnly: true })
  loginNonceExpiry: Date;

  @Column({ nullable: true, length: 10 })
  @Exclude({ toPlainOnly: true })
  forgotPasswordNonce: string;

  @Column({ type: 'datetime', nullable: true })
  @Exclude({ toPlainOnly: true })
  forgotPasswordNonceExpiry: Date;

  @Column({
    type: 'decimal',
    precision: 3,
    scale: 2,
    default: 0,
    transformer: {
      to: (value: number | null) => value,
      from: (value: string | null) => (value !== null ? parseFloat(value) : 0),
    },
  })
  averageRating: number;

  @Column({ type: 'int', default: 0 })
  totalRatings: number;

  @OneToMany(() => VendorRating, (rating) => rating.vendor)
  ratings: VendorRating[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
