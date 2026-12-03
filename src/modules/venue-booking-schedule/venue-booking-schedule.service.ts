import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { VenueBookingSchedule } from './entities/venue-booking-schedule.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { CreateVenueScheduleDto } from './dto/create-venue-schedule.dto';
import { UpdateVenueScheduleDto } from './dto/update-venue-schedule.dto';
import { QueryVenueScheduleDto } from './dto/query-venue-schedule.dto';

@Injectable()
export class VenueBookingScheduleService {
  constructor(
    @InjectRepository(VenueBookingSchedule)
    private readonly scheduleRepository: Repository<VenueBookingSchedule>,
    @InjectRepository(Vendor)
    private readonly vendorRepository: Repository<Vendor>,
  ) {}

  /**
   * Helper: Normalize date string to YYYY-MM-DD
   */
  private normalizeDate(dateStr: string): string {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) {
      throw new BadRequestException('Invalid date format. Expected YYYY-MM-DD.');
    }
    return d.toISOString().split('T')[0];
  }

  /**
   * Add a new schedule date / note for a vendor
   */
  async create(dto: CreateVenueScheduleDto, currentVendorId?: string) {
    const targetVendorId = currentVendorId || dto.vendorId;

    if (!targetVendorId) {
      throw new BadRequestException('vendorId is required');
    }

    const vendor = await this.vendorRepository.findOne({
      where: { vendorId: targetVendorId },
    });

    if (!vendor) {
      throw new NotFoundException(`Vendor with ID '${targetVendorId}' not found`);
    }

    const formattedDate = this.normalizeDate(dto.date);

    const schedule = this.scheduleRepository.create({
      vendorId: targetVendorId,
      date: formattedDate,
      note: dto.note ? dto.note.trim() : null,
    });

    const saved = await this.scheduleRepository.save(schedule);

    return {
      message: 'Venue schedule note added successfully',
      schedule: {
        id: saved.id,
        vendorId: saved.vendorId,
        vendorName: vendor.name,
        businessName: vendor.businessName,
        date: saved.date,
        note: saved.note,
        createdAt: saved.createdAt,
        updatedAt: saved.updatedAt,
      },
    };
  }

  /**
   * Update an existing schedule note by ID
   */
  async update(
    id: number,
    dto: UpdateVenueScheduleDto,
    currentVendorId?: string,
  ) {
    const schedule = await this.scheduleRepository.findOne({
      where: { id },
      relations: ['vendor'],
    });

    if (!schedule) {
      throw new NotFoundException(`Schedule with ID ${id} not found`);
    }

    if (currentVendorId && schedule.vendorId !== currentVendorId) {
      throw new ForbiddenException(
        'You are not authorized to update another vendor’s schedule',
      );
    }

    if (dto.date !== undefined) {
      schedule.date = this.normalizeDate(dto.date);
    }

    if (dto.note !== undefined) {
      schedule.note = dto.note ? dto.note.trim() : null;
    }

    const updated = await this.scheduleRepository.save(schedule);

    return {
      message: 'Venue schedule note updated successfully',
      schedule: {
        id: updated.id,
        vendorId: updated.vendorId,
        vendorName: updated.vendor?.name,
        businessName: updated.vendor?.businessName,
        date: updated.date,
        note: updated.note,
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt,
      },
    };
  }

  /**
   * Get all schedule notes for a specific vendor with optional date/month/year filtering
   */
  async findByVendorId(vendorId: string, query?: QueryVenueScheduleDto) {
    const vendor = await this.vendorRepository.findOne({
      where: { vendorId },
    });

    if (!vendor) {
      throw new NotFoundException(`Vendor with ID '${vendorId}' not found`);
    }

    const qb = this.scheduleRepository
      .createQueryBuilder('schedule')
      .where('schedule.vendorId = :vendorId', { vendorId });

    if (query?.year && query?.month) {
      const monthStr = String(query.month).padStart(2, '0');
      qb.andWhere("schedule.date LIKE :yearMonth", {
        yearMonth: `${query.year}-${monthStr}%`,
      });
    } else if (query?.year) {
      qb.andWhere("schedule.date LIKE :year", {
        year: `${query.year}%`,
      });
    }

    if (query?.startDate) {
      qb.andWhere('schedule.date >= :startDate', {
        startDate: this.normalizeDate(query.startDate),
      });
    }

    if (query?.endDate) {
      qb.andWhere('schedule.date <= :endDate', {
        endDate: this.normalizeDate(query.endDate),
      });
    }

    qb.orderBy('schedule.date', 'ASC');

    if (!query?.page || !query?.limit) {
      const schedules = await qb.getMany();
      return {
        vendorId,
        vendorName: vendor.name,
        businessName: vendor.businessName,
        total: schedules.length,
        schedules: schedules.map((s) => ({
          id: s.id,
          date: s.date,
          note: s.note,
          createdAt: s.createdAt,
          updatedAt: s.updatedAt,
        })),
      };
    }

    const page = Number(query.page);
    const limit = Number(query.limit);
    const skip = (page - 1) * limit;

    const [schedules, total] = await qb
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    return {
      vendorId,
      vendorName: vendor.name,
      businessName: vendor.businessName,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      schedules: schedules.map((s) => ({
        id: s.id,
        date: s.date,
        note: s.note,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
      })),
    };
  }

  /**
   * Get single schedule note details by ID
   */
  async findById(id: number) {
    const schedule = await this.scheduleRepository.findOne({
      where: { id },
      relations: ['vendor'],
    });

    if (!schedule) {
      throw new NotFoundException(`Schedule with ID ${id} not found`);
    }

    return {
      id: schedule.id,
      vendorId: schedule.vendorId,
      vendorName: schedule.vendor?.name,
      businessName: schedule.vendor?.businessName,
      date: schedule.date,
      note: schedule.note,
      createdAt: schedule.createdAt,
      updatedAt: schedule.updatedAt,
    };
  }

  /**
   * Get all schedule notes across all vendors (with pagination & filters)
   */
  async findAll(query?: QueryVenueScheduleDto) {
    const qb = this.scheduleRepository
      .createQueryBuilder('schedule')
      .leftJoinAndSelect('schedule.vendor', 'vendor');

    if (query?.vendorId) {
      qb.andWhere('schedule.vendorId = :vendorId', {
        vendorId: query.vendorId,
      });
    }

    if (query?.year && query?.month) {
      const monthStr = String(query.month).padStart(2, '0');
      qb.andWhere("schedule.date LIKE :yearMonth", {
        yearMonth: `${query.year}-${monthStr}%`,
      });
    } else if (query?.year) {
      qb.andWhere("schedule.date LIKE :year", {
        year: `${query.year}%`,
      });
    }

    if (query?.startDate) {
      qb.andWhere('schedule.date >= :startDate', {
        startDate: this.normalizeDate(query.startDate),
      });
    }

    if (query?.endDate) {
      qb.andWhere('schedule.date <= :endDate', {
        endDate: this.normalizeDate(query.endDate),
      });
    }

    qb.orderBy('schedule.date', 'DESC');

    const page = query?.page ? Number(query.page) : 1;
    const limit = query?.limit ? Number(query.limit) : 20;
    const skip = (page - 1) * limit;

    const [schedules, total] = await qb
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    return {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      schedules: schedules.map((s) => ({
        id: s.id,
        vendorId: s.vendorId,
        vendorName: s.vendor?.name || null,
        businessName: s.vendor?.businessName || null,
        date: s.date,
        note: s.note,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
      })),
    };
  }

  /**
   * Delete a particular schedule note by ID
   */
  async remove(id: number, currentVendorId?: string) {
    const schedule = await this.scheduleRepository.findOne({
      where: { id },
    });

    if (!schedule) {
      throw new NotFoundException(`Schedule with ID ${id} not found`);
    }

    if (currentVendorId && schedule.vendorId !== currentVendorId) {
      throw new ForbiddenException(
        'You are not authorized to delete another vendor’s schedule note',
      );
    }

    await this.scheduleRepository.remove(schedule);

    return {
      message: 'Venue schedule note deleted successfully',
      id,
    };
  }
}
