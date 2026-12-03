import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export enum ChatMessageType {
  TEXT = 'TEXT',
  IMAGE = 'IMAGE',
  AUDIO = 'AUDIO',
  PROPOSAL = 'PROPOSAL',
  LOCATION = 'LOCATION',
}

@Entity('chat_messages')
@Index(['senderUserId', 'receiverUserId'])
@Index(['receiverUserId', 'isRead'])
@Index(['createdAt'])
export class ChatMessage {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Column({ length: 30 })
  @Index()
  senderUserId: string;

  @Column({ length: 30 })
  @Index()
  receiverUserId: string;

  @Column({ type: 'text' })
  message: string;

  @Column({
    type: 'enum',
    enum: ChatMessageType,
    default: ChatMessageType.TEXT,
  })
  messageType: ChatMessageType;

  @Column({ nullable: true, length: 500 })
  mediaUrl?: string;

  @Column({ default: false })
  isRead: boolean;

  @Column({ type: 'datetime', nullable: true })
  readAt?: Date;

  @Column({ default: false })
  isDelivered: boolean;

  @Column({ type: 'datetime', nullable: true })
  deliveredAt?: Date;

  @Column({ type: 'simple-json', nullable: true })
  metadata?: Record<string, any>;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
