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
import { Admin } from '../../modules/admin/entities/admin.entity';
import { ProfileStatus } from '../enums/profile-status.enum';

@Injectable()
export class UserOrAdminJwtAuthGuard implements CanActivate {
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
    const userSecret = this.configService.get<string>('userJwt.secret');
    const adminSecret = this.configService.get<string>('adminJwt.secret');

    // 1. Try User JWT verification
    try {
      const userPayload = this.jwtService.verify(token, {
        secret: userSecret,
      });

      const userId = userPayload.userId || userPayload.sub || userPayload.id;

      if (userId) {
        const userRepo = this.dataSource.getRepository(User);
        const user = await userRepo.findOne({ where: { userId } });

        if (user) {
          if (user.profile_status === ProfileStatus.BLOCKED || !user.isActive) {
            throw new ForbiddenException(
              'Your account has been blocked by the administrator. Please contact support@kalyanutsav.com.',
            );
          }
          request.user = user;
          (request as any).authActorType = 'user';
          return true;
        }
      }
    } catch (e: any) {
      if (e instanceof UnauthorizedException || e instanceof ForbiddenException) {
        throw e;
      }
      // Continue to Admin verification if not a user token
    }

    // 2. Try Admin JWT verification
    try {
      const adminPayload = this.jwtService.verify(token, {
        secret: adminSecret,
      });

      const adminId = adminPayload.sub || adminPayload.id;

      if (adminId) {
        const adminRepo = this.dataSource.getRepository(Admin);
        const admin = await adminRepo.findOne({ where: { id: adminId } });

        if (admin && admin.isActive) {
          request.user = admin;
          (request as any).authActorType = 'admin';
          return true;
        }
      }
    } catch (e: any) {
      if (e instanceof UnauthorizedException) {
        throw e;
      }
      // Token failed admin check
    }

    throw new UnauthorizedException(
      'Authentication required. Please provide a valid User or Admin Bearer token.',
    );
  }
}
