import { ForbiddenException, Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../entities/user.entity';
import { TokenType } from '../../../common/enums/token-type.enum';
import { ProfileStatus } from '../../../common/enums/profile-status.enum';

export interface UserJwtPayload {
  sub: string;
  userId: string;
  phone: string;
  tokenType: TokenType;
}

@Injectable()
export class UserJwtStrategy extends PassportStrategy(Strategy, 'user-jwt') {
  constructor(
    private readonly configService: ConfigService,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('userJwt.secret'),
    });
  }

  async validate(payload: UserJwtPayload): Promise<User | null> {
    if (payload.tokenType !== TokenType.USER) {
      return null;
    }

    const user = await this.userRepository.findOne({
      where: { userId: payload.userId || payload.sub },
    });

    if (!user) {
      return null;
    }

    if (user.profile_status === ProfileStatus.BLOCKED || !user.isActive) {
      throw new ForbiddenException(
        'Your account has been blocked by the administrator. Please contact support@kalyanutsav.com.',
      );
    }

    return user;
  }
}
