import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('user_subscription_plans')
export class UserSubscriptionPlan {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, length: 100 })
  name: string;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: {
      to: (value: number) => value,
      from: (value: string | null) => (value !== null ? parseFloat(value) : 0),
    },
  })
  price: number;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: {
      to: (value: number | undefined) => value,
      from: (value: string | null) => (value !== null && value !== undefined ? parseFloat(value) : null),
    },
  })
  originalPrice?: number;

  @Column({ type: 'int' })
  duration: number;

  @Column({ type: 'simple-json', nullable: true })
  features: string[];

  @Column({ type: 'simple-json', nullable: true })
  featureConfig: Record<string, any>;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}


