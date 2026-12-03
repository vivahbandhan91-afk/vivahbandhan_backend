import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Vendor } from '../entities/vendor.entity';
import { TokenType } from '../../../common/enums/token-type.enum';
import { VendorStatus } from '../../../common/enums/vendor-status.enum';

export interface VendorJwtPayload {
  sub: string;
  vendorId: string;
  phone: string;
  business_type: string;
  tokenType: TokenType;
}

@Injectable()
export class VendorJwtStrategy extends PassportStrategy(Strategy, 'vendor-jwt') {
  constructor(
    private readonly configService: ConfigService,
    @InjectRepository(Vendor)
    private readonly vendorRepository: Repository<Vendor>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('vendorJwt.secret'),
    });
  }

  async validate(payload: any): Promise<Vendor | null> {
    if (payload.tokenType && String(payload.tokenType).toUpperCase() !== 'VENDOR') {
      return null;
    }

    const vendorId = payload.vendorId || payload.sub;
    if (!vendorId) {
      return null;
    }

    const vendor = await this.vendorRepository.findOne({
      where: { vendorId },
    });

    if (!vendor) {
      return null;
    }

    if (vendor.status === VendorStatus.BLOCKED || vendor.isActive === false) {
      throw new UnauthorizedException('Vendor account has been blocked or deactivated');
    }

    return vendor;
  }
}
