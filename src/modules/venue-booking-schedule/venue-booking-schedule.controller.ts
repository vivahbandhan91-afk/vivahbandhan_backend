import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseIntPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { VenueBookingScheduleService } from './venue-booking-schedule.service';
import { CreateVenueScheduleDto } from './dto/create-venue-schedule.dto';
import { UpdateVenueScheduleDto } from './dto/update-venue-schedule.dto';
import { QueryVenueScheduleDto } from './dto/query-venue-schedule.dto';
import { VendorJwtAuthGuard } from '../../common/guards/vendor-jwt-auth.guard';
import { VendorOrAdminJwtAuthGuard } from '../../common/guards/vendor-or-admin-jwt-auth.guard';
import { CurrentVendor } from '../../common/decorators/current-vendor.decorator';
import { Public } from '../../common/decorators/public.decorator';

@ApiTags('Venue Booking Schedule & Notes API')
@Controller([
  'venue-booking-schedule',
  'venue-schedule',
  'vendor-schedule',
  'vendor/venue-schedule',
])
export class VenueBookingScheduleController {
  constructor(
    private readonly scheduleService: VenueBookingScheduleService,
  ) {}

  // ---------------- CREATE / ADD SCHEDULE NOTE ---------------- //

  @UseGuards(VendorOrAdminJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @ApiBearerAuth('admin-jwt')
  @Post(['add', 'create'])
  @ApiOperation({
    summary:
      'Add a new schedule date and note for a vendor (Vendor / Admin authenticated)',
  })
  @ApiResponse({
    status: 201,
    description: 'Venue schedule note added successfully',
  })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 404, description: 'Vendor not found' })
  create(
    @Body() dto: CreateVenueScheduleDto,
    @CurrentVendor('vendorId') loggedInVendorId?: string,
  ) {
    return this.scheduleService.create(dto, loggedInVendorId);
  }

  @UseGuards(VendorOrAdminJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @ApiBearerAuth('admin-jwt')
  @Post(['add/:vendorId', 'create/:vendorId'])
  @ApiOperation({
    summary: 'Add a new schedule date and note by vendorId in route parameter',
  })
  @ApiParam({
    name: 'vendorId',
    example: 'VBVEN123456',
    description: 'Unique Vendor ID',
  })
  @ApiResponse({
    status: 201,
    description: 'Venue schedule note added successfully',
  })
  createByParam(
    @Param('vendorId') vendorId: string,
    @Body() dto: CreateVenueScheduleDto,
    @CurrentVendor('vendorId') loggedInVendorId?: string,
  ) {
    return this.scheduleService.create(
      { ...dto, vendorId: vendorId || dto.vendorId },
      loggedInVendorId,
    );
  }

  // ---------------- UPDATE / EDIT SCHEDULE NOTE ---------------- //

  @UseGuards(VendorOrAdminJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @ApiBearerAuth('admin-jwt')
  @Patch(['update/:id', 'edit/:id'])
  @ApiOperation({
    summary: 'Update / edit a schedule date or note by ID (Vendor / Admin)',
  })
  @ApiParam({
    name: 'id',
    example: 1,
    description: 'Schedule record ID',
  })
  @ApiResponse({
    status: 200,
    description: 'Venue schedule note updated successfully',
  })
  @ApiResponse({ status: 403, description: 'Forbidden to edit another vendor note' })
  @ApiResponse({ status: 404, description: 'Schedule not found' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateVenueScheduleDto,
    @CurrentVendor('vendorId') loggedInVendorId?: string,
  ) {
    return this.scheduleService.update(id, dto, loggedInVendorId);
  }

  // ---------------- GET SCHEDULES BY VENDOR ---------------- //

  @Public()
  @Get(['vendor/:vendorId', 'byVendor/:vendorId'])
  @ApiOperation({
    summary:
      'Get all schedule dates & notes for a specific vendor (Public endpoint, supports ?month=10&year=2026 or date range)',
  })
  @ApiParam({
    name: 'vendorId',
    example: 'VBVEN123456',
    description: 'Unique Vendor ID',
  })
  @ApiResponse({
    status: 200,
    description: 'Vendor schedules retrieved successfully',
  })
  @ApiResponse({ status: 404, description: 'Vendor not found' })
  getByVendor(
    @Param('vendorId') vendorId: string,
    @Query() query: QueryVenueScheduleDto,
  ) {
    return this.scheduleService.findByVendorId(vendorId, query);
  }

  @UseGuards(VendorJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @Get(['my-schedules', 'mySchedules', 'mine'])
  @ApiOperation({
    summary: 'Get all schedule notes for the logged-in vendor',
  })
  @ApiResponse({
    status: 200,
    description: 'Logged-in vendor schedules retrieved successfully',
  })
  getMySchedules(
    @CurrentVendor('vendorId') vendorId: string,
    @Query() query: QueryVenueScheduleDto,
  ) {
    return this.scheduleService.findByVendorId(vendorId, query);
  }

  // ---------------- GET ALL / GET SINGLE ---------------- //

  @Public()
  @Get(['getAll', 'all'])
  @ApiOperation({
    summary:
      'Get all venue schedule notes across vendors with pagination (Admin / Public)',
  })
  @ApiResponse({
    status: 200,
    description: 'All schedules retrieved successfully',
  })
  getAll(@Query() query: QueryVenueScheduleDto) {
    return this.scheduleService.findAll(query);
  }

  @Public()
  @Get(['get/:id', ':id'])
  @ApiOperation({
    summary: 'Get single venue schedule note by ID',
  })
  @ApiParam({
    name: 'id',
    example: 1,
    description: 'Schedule record ID',
  })
  @ApiResponse({
    status: 200,
    description: 'Schedule note retrieved successfully',
  })
  @ApiResponse({ status: 404, description: 'Schedule not found' })
  getById(@Param('id', ParseIntPipe) id: number) {
    return this.scheduleService.findById(id);
  }

  // ---------------- DELETE PARTICULAR SCHEDULE ---------------- //

  @UseGuards(VendorOrAdminJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @ApiBearerAuth('admin-jwt')
  @Delete(['delete/:id', ':id'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete a particular schedule note by ID (Vendor / Admin)',
  })
  @ApiParam({
    name: 'id',
    example: 1,
    description: 'Schedule record ID to delete',
  })
  @ApiResponse({
    status: 200,
    description: 'Schedule note deleted successfully',
  })
  @ApiResponse({ status: 403, description: 'Forbidden to delete another vendor note' })
  @ApiResponse({ status: 404, description: 'Schedule not found' })
  delete(
    @Param('id', ParseIntPipe) id: number,
    @CurrentVendor('vendorId') loggedInVendorId?: string,
  ) {
    return this.scheduleService.remove(id, loggedInVendorId);
  }
}
