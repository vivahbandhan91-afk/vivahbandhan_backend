import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

@Entity('user_contact_views')
@Index(['viewerUserId', 'viewedUserId'], { unique: true })
@Index(['viewerUserId'])
@Index(['viewedUserId'])
export class UserContactView {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 30, comment: 'UserId of the user who viewed the contact' })
  viewerUserId: string;

  @Column({ length: 30, comment: 'UserId whose contact was unlocked' })
  viewedUserId: string;

  @Column({ type: 'int', nullable: true, comment: 'Associated subscription ID' })
  subscriptionId: number;

  @CreateDateColumn()
  createdAt: Date;
}
