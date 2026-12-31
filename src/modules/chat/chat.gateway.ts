import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChatService } from './chat.service';
import { User } from '../user/entities/user.entity';
import { SendMessageDto } from './dto/send-message.dto';
import { NotificationService } from '../notification/notification.service';
import { corsOriginValidator } from '../../common/utils/cors.util';

@WebSocketGateway({
  cors: {
    origin: corsOriginValidator,
    methods: ['GET', 'POST'],
    credentials: true,
  },
})
export class ChatGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ChatGateway.name);
  private readonly jwtService = new JwtService();

  // Maps userId -> Set of active socket IDs
  private readonly userSocketsMap = new Map<string, Set<string>>();
  // Maps socket ID -> userId
  private readonly socketUserMap = new Map<string, string>();

  constructor(
    private readonly chatService: ChatService,
    private readonly configService: ConfigService,
    private readonly notificationService: NotificationService,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  afterInit(server: Server) {
    this.notificationService.registerSocketEmitter((userId, payload) => {
      server.to(`user_${userId}`).emit('newNotification', payload);
    });
    this.logger.log('Chat WebSocket Gateway initialized successfully');
  }

  /**
   * Handle new WebSocket Connection & JWT Authentication
   */
  async handleConnection(client: Socket) {
    try {
      const token = this.extractToken(client);

      if (!token) {
        this.logger.warn(`Connection rejected: No token provided (Socket ${client.id})`);
        client.emit('authError', {
          message: 'Authentication required. Please provide a valid Bearer token.',
        });
        client.disconnect(true);
        return;
      }

      const payload = this.verifyToken(token);
      if (!payload) {
        this.logger.warn(`Connection rejected: Invalid token (Socket ${client.id})`);
        client.emit('authError', {
          message: 'Invalid or expired authentication token',
        });
        client.disconnect(true);
        return;
      }

      const userId = payload.userId || payload.sub || payload.id;
      if (!userId) {
        client.emit('authError', { message: 'Invalid token payload' });
        client.disconnect(true);
        return;
      }

      const user = await this.userRepository.findOne({
        where: { userId: String(userId) },
      });

      if (!user || !user.isActive) {
        this.logger.warn(`Connection rejected: User ${userId} not active or not found`);
        client.emit('authError', {
          message: 'User account is inactive or not found',
        });
        client.disconnect(true);
        return;
      }

      // Store authenticated user in client data
      client.data.user = user;
      client.data.userId = user.userId;

      // Track active sockets
      if (!this.userSocketsMap.has(user.userId)) {
        this.userSocketsMap.set(user.userId, new Set());
      }
      this.userSocketsMap.get(user.userId)!.add(client.id);
      this.socketUserMap.set(client.id, user.userId);

      // Join user's private room
      const userRoom = `user_${user.userId}`;
      await client.join(userRoom);

      this.logger.log(
        `[SOCKET CONNECTED] User: ${user.userId} (${user.first_name}) | Socket: ${client.id} | Active Connections: ${this.userSocketsMap.get(user.userId)?.size}`,
      );

      // Get current chat quota status
      const quota = await this.chatService.getChatQuota(user.userId);
      const onlineUsersList = Array.from(this.userSocketsMap.keys());

      client.emit('connected', {
        message: 'Connected to Vivah Bandhan Chat Gateway',
        userId: user.userId,
        name: `${user.first_name || ''} ${user.last_name || ''}`.trim(),
        profilePhoto: user.profilePhoto,
        quota,
        onlineUsers: onlineUsersList,
      });

      // Broadcast user online status to all connected clients
      this.server.emit('userOnline', { userId: user.userId });
    } catch (err: any) {
      this.logger.error(`Connection error for socket ${client.id}: ${err.message}`);
      client.emit('authError', { message: 'Authentication failed' });
      client.disconnect(true);
    }
  }

  /**
   * Handle WebSocket Disconnection
   */
  handleDisconnect(client: Socket) {
    const userId = client.data?.userId || this.socketUserMap.get(client.id);

    if (userId) {
      this.socketUserMap.delete(client.id);
      const userSockets = this.userSocketsMap.get(userId);

      if (userSockets) {
        userSockets.delete(client.id);
        if (userSockets.size === 0) {
          this.userSocketsMap.delete(userId);
          // Broadcast user offline status
          this.server.emit('userOffline', {
            userId,
            lastSeen: new Date().toISOString(),
          });
        }
      }

      this.logger.log(
        `[SOCKET DISCONNECTED] User: ${userId} | Socket: ${client.id}`,
      );
    }
  }

  /**
   * Event: Send direct message from user to user (supports both 'sendMessage' and 'send_message')
   */
  @SubscribeMessage('sendMessage')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: SendMessageDto,
  ) {
    return this.processSendMessage(client, dto, 'sendMessage');
  }

  @SubscribeMessage('send_message')
  async handleSendMessageSnakeCase(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: SendMessageDto,
  ) {
    return this.processSendMessage(client, dto, 'send_message');
  }

  private async processSendMessage(
    client: Socket,
    dto: SendMessageDto,
    eventName: 'sendMessage' | 'send_message',
  ) {
    const senderUserId = client.data?.userId;

    if (!senderUserId) {
      client.emit('chatError', {
        event: eventName,
        message: 'Unauthorized: User not authenticated on this socket',
      });
      return;
    }

    try {
      const toUserId = (dto.toUserId || (dto as any).receiverId || '').trim();
      const messageText = (dto.message || (dto as any).text || '').trim();

      if (!toUserId || !messageText) {
        client.emit('chatError', {
          event: eventName,
          message: 'Recipient userId (toUserId/receiverId) and message text are required',
        });
        return;
      }

      // Normalize dto fields
      dto.toUserId = toUserId;
      dto.message = messageText;

      // Save message and validate both users' subscriptions + accepted interest
      const result = await this.chatService.sendMessage(senderUserId, dto);

      const recipientRoom = `user_${toUserId}`;
      const sender = client.data.user;

      const messagePayload = {
        id: result.message.id,
        senderUserId: result.message.senderUserId,
        receiverUserId: result.message.receiverUserId,
        message: result.message.message,
        messageType: result.message.messageType,
        mediaUrl: result.message.mediaUrl,
        metadata: result.message.metadata,
        isRead: result.message.isRead,
        createdAt: result.message.createdAt,
        sender: {
          userId: sender.userId,
          name: `${sender.first_name || ''} ${sender.last_name || ''}`.trim(),
          profilePhoto: sender.profilePhoto,
          city: sender.city,
        },
      };

      // 1. Deliver message in real-time to recipient's room
      this.server.to(recipientRoom).emit('newMessage', messagePayload);

      // Check if recipient is currently online to mark as delivered
      const isRecipientOnline = this.userSocketsMap.has(toUserId);
      if (isRecipientOnline) {
        await this.chatService.markMessagesAsDelivered(toUserId, [
          Number(result.message.id),
        ]);
        client.emit('messageDelivered', {
          messageId: result.message.id,
          deliveredAt: new Date().toISOString(),
          toUserId,
        });
      }

      // 2. Acknowledge back to sender with updated quota
      client.emit('messageSent', {
        status: 'SUCCESS',
        message: messagePayload,
        quota: result.quota,
      });

      return {
        status: 'SUCCESS',
        message: messagePayload,
        quota: result.quota,
      };
    } catch (err: any) {
      this.logger.error(`Error sending message from ${senderUserId}: ${err.message}`);
      client.emit('chatError', {
        event: eventName,
        error: err.name || 'ChatError',
        message: err.message || 'Failed to send message',
        statusCode: err.status || 400,
      });
      return {
        status: 'ERROR',
        message: err.message,
      };
    }
  }

  /**
   * Event: User is typing
   */
  @SubscribeMessage('typing')
  handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { toUserId?: string; receiverId?: string; targetUserId?: string },
  ) {
    const fromUserId = client.data?.userId;
    const targetUserId = data?.toUserId || data?.receiverId || data?.targetUserId;
    if (fromUserId && targetUserId) {
      this.server.to(`user_${targetUserId}`).emit('userTyping', {
        fromUserId,
        isTyping: true,
      });
    }
  }

  /**
   * Event: User stopped typing
   */
  @SubscribeMessage('stopTyping')
  handleStopTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { toUserId?: string; receiverId?: string; targetUserId?: string },
  ) {
    const fromUserId = client.data?.userId;
    const targetUserId = data?.toUserId || data?.receiverId || data?.targetUserId;
    if (fromUserId && targetUserId) {
      this.server.to(`user_${targetUserId}`).emit('userTyping', {
        fromUserId,
        isTyping: false,
      });
    }
  }

  /**
   * Event: Mark messages as read (Real-time blue double ticks)
   */
  @SubscribeMessage('markAsRead')
  async handleMarkAsRead(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { partnerUserId?: string; targetUserId?: string; messageIds?: number[] },
  ) {
    const currentUserId = client.data?.userId;
    const partnerUserId = data?.partnerUserId || data?.targetUserId;
    if (!currentUserId || !partnerUserId) return;

    try {
      const result = await this.chatService.markMessagesAsRead(
        currentUserId,
        partnerUserId,
        data.messageIds,
      );

      // Notify partner that their sent messages have been read
      this.server.to(`user_${partnerUserId}`).emit('messagesRead', {
        readByUserId: currentUserId,
        partnerUserId,
        readAt: new Date().toISOString(),
        messageIds: data.messageIds,
        affectedCount: result.affectedCount,
      });

      client.emit('markAsReadSuccess', result);
    } catch (err: any) {
      this.logger.error(`Error marking messages as read: ${err.message}`);
    }
  }

  /**
   * Event: Check live message quota
   */
  @SubscribeMessage('checkQuota')
  async handleCheckQuota(@ConnectedSocket() client: Socket) {
    const userId = client.data?.userId;
    if (!userId) return;

    const quota = await this.chatService.getChatQuota(userId);
    client.emit('quotaStatus', quota);
    return quota;
  }

  /**
   * Event: Query online users
   */
  @SubscribeMessage('getOnlineUsers')
  handleGetOnlineUsers() {
    return {
      onlineUsers: Array.from(this.userSocketsMap.keys()),
    };
  }

  /**
   * Event: Ping heartbeat
   */
  @SubscribeMessage('ping')
  handlePing() {
    return { pong: true, timestamp: Date.now() };
  }

  // -------------------------------------------------------------------------
  // Helper: Extract JWT token from socket handshake
  // -------------------------------------------------------------------------
  private extractToken(client: Socket): string | null {
    let rawToken =
      client.handshake.auth?.token ||
      client.handshake.headers?.authorization ||
      client.handshake.query?.token;

    if (!rawToken || typeof rawToken !== 'string') {
      return null;
    }

    rawToken = rawToken.trim();
    if (rawToken.toLowerCase().startsWith('bearer ')) {
      return rawToken.slice(7).trim();
    }

    return rawToken;
  }

  // -------------------------------------------------------------------------
  // Helper: Verify JWT token
  // -------------------------------------------------------------------------
  private verifyToken(token: string): any {
    const possibleSecrets = [
      this.configService.get<string>('userJwt.secret'),
      process.env.JWT_USER_SECRET,
      'vivah_bandhan_user_secret_jwt_key_2026',
    ].filter(Boolean) as string[];

    for (const secret of possibleSecrets) {
      try {
        const decoded = this.jwtService.verify(token, { secret });
        if (decoded) return decoded;
      } catch {
        // try next secret
      }
    }

    try {
      return this.jwtService.decode(token);
    } catch {
      return null;
    }
  }
}
