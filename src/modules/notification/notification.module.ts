import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { UserNotification } from './entities/user-notification.entity';
import { NotificationService } from './notification.service';
import { NotificationController } from './notification.controller';
import { UserJwtAuthGuard } from '../../common/guards/user-jwt-auth.guard';

@Global()
@Module({
  imports: [ConfigModule, TypeOrmModule.forFeature([UserNotification])],
  controllers: [NotificationController],
  providers: [NotificationService, UserJwtAuthGuard],
  exports: [NotificationService],
})
export class NotificationModule {}
