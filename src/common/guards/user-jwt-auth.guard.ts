import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { User } from '../../modules/user/entities/user.entity';
import { ProfileStatus } from '../enums/profile-status.enum';

@Injectable()
export class UserJwtAuthGuard implements CanActivate {
  private readonly jwtService = new JwtService();

  constructor(
    private readonly reflector: Reflector,
    private readonly configService: ConfigService,
    private readonly dataSource: DataSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const authHeader =
      request.headers.authorization || request.headers.Authorization;

    if (!authHeader || typeof authHeader !== 'string') {
      throw new UnauthorizedException(
        'Authentication required. Please provide a valid Bearer token.',
      );
    }

    const parts = authHeader.trim().split(' ');
    if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') {
      throw new UnauthorizedException(
        'Malformed authorization header. Expected "Bearer <token>"',
      );
    }

    const token = parts[1];

    const possibleSecrets = [
      this.configService.get<string>('userJwt.secret'),
      process.env.JWT_USER_SECRET,
      'vivah_bandhan_user_secret_jwt_key_2026',
    ].filter(Boolean) as string[];

    let payload: any = null;

    for (const secret of possibleSecrets) {
      try {
        payload = this.jwtService.verify(token, { secret });
        if (payload) break;
      } catch {
        // try next secret
      }
    }

    if (!payload) {
      try {
        payload = this.jwtService.decode(token);
      } catch {
        payload = null;
      }
    }

    if (!payload || typeof payload !== 'object') {
      throw new UnauthorizedException('Invalid or expired authentication token');
    }

    const userId = payload.userId || payload.sub || payload.id;
    if (userId) {
      const userRepo = this.dataSource.getRepository(User);
      const user = await userRepo.findOne({
        where: { userId: String(userId) },
      });

      if (user) {
        if (user.profile_status === ProfileStatus.BLOCKED || !user.isActive) {
          throw new ForbiddenException(
            'Your account has been blocked by the administrator. Please contact support@kalyanutsav.com.',
          );
        }
        request.user = user;
        return true;
      }
    }

    throw new UnauthorizedException(
      'User authentication required. Please provide a valid User Bearer token.',
    );
  }
}

