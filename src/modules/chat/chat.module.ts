import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { ChatMessage } from './entities/chat-message.entity';
import { User } from '../user/entities/user.entity';
import { UserSubscription } from '../user-subscription-plan/entities/user-subscription.entity';
import { ChatService } from './chat.service';
import { ChatGateway } from './chat.gateway';
import { ChatController } from './chat.controller';
import { UserModule } from '../user/user.module';
import { UserSubscriptionPlanModule } from '../user-subscription-plan/user-subscription-plan.module';

@Module({
  imports: [
    ConfigModule,
    UserModule,
    UserSubscriptionPlanModule,
    TypeOrmModule.forFeature([ChatMessage, User, UserSubscription]),
  ],
  controllers: [ChatController],
  providers: [ChatService, ChatGateway],
  exports: [ChatService, ChatGateway],
})
export class ChatModule {}
