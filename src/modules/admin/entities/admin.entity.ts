import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  BeforeInsert,
} from 'typeorm';
import { Exclude } from 'class-transformer';
import { AdminRole } from '../../../common/enums/admin-role.enum';

@Entity('admins')
export class Admin {
  @PrimaryColumn({ type: 'varchar', length: 20 })
  id: string;

  @BeforeInsert()
  generateId() {
    if (!this.id) {
      const random = Math.floor(100000 + Math.random() * 900000);
      this.id = `ADM-${random}`;
    }
  }

  @Column({ length: 100 })
  name: string;

  @Column({ unique: true, length: 150 })
  email: string;

  @Column()
  @Exclude({ toPlainOnly: true })
  password: string;

  @Column({
    type: 'enum',
    enum: AdminRole,
    default: AdminRole.ADMIN,
  })
  role: AdminRole;

  @Column({ default: true })
  isActive: boolean;

  @Column({ nullable: true, length: 10 })
  @Exclude({ toPlainOnly: true })
  resetPasswordOtp: string;

  @Column({ type: 'datetime', nullable: true })
  @Exclude({ toPlainOnly: true })
  resetPasswordExpires: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
