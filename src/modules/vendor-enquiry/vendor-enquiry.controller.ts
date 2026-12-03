import {
  Controller,
  Post,
  Get,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';

import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { VendorEnquiryService } from './vendor-enquiry.service';
import { CreateVendorEnquiryDto } from './dto/create-vendor-enquiry.dto';
import { UpdateVendorEnquiryStatusDto } from './dto/update-vendor-enquiry-status.dto';
import {
  AdminQueryVendorEnquiryDto,
  QueryVendorEnquiryDto,
} from './dto/query-vendor-enquiry.dto';
import { UserJwtAuthGuard } from '../../common/guards/user-jwt-auth.guard';
import { VendorJwtAuthGuard } from '../../common/guards/vendor-jwt-auth.guard';
import { AdminJwtAuthGuard } from '../../common/guards/admin-jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CurrentVendor } from '../../common/decorators/current-vendor.decorator';

@ApiTags('Vendor Customer Enquiry API')
@Controller([
  'vendor-enquiry',
  'vendor/enquiry',
  'vendor-enquiries',
])
export class VendorEnquiryController {
  constructor(private readonly enquiryService: VendorEnquiryService) {}

  // =========================================================================
  // 1. USER SUBMIT ENQUIRY (USER AUTHENTICATED WITH TOKEN)
  // =========================================================================

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Post(['submit', 'create', ''])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Submit Customer Enquiry for a Vendor (Requires User JWT Token)',
    description:
      'Requires matrimonial user authentication token. Automatically extracts and stores userId in database. Form includes vendorId, eventDate, and optional overrides for fullName, mobileNumber, and message.',
  })
  @ApiResponse({
    status: 200,
    description: 'Enquiry submitted successfully and userId saved in database',
  })
  @ApiResponse({ status: 401, description: 'User JWT authentication required' })
  @ApiResponse({ status: 404, description: 'User or Vendor not found' })
  async submitEnquiry(
    @CurrentUser('userId') userId: string,
    @Body() dto: CreateVendorEnquiryDto,
  ) {
    return await this.enquiryService.createEnquiry(userId, dto);
  }

  // =========================================================================
  // 2. USER: VIEW MY SENT VENDOR ENQUIRIES
  // =========================================================================

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Get(['user/my-sent-enquiries', 'user/sent', 'my-sent'])
  @ApiOperation({
    summary: 'Get all vendor enquiries submitted by the logged-in user',
  })
  @ApiResponse({
    status: 200,
    description: 'List of enquiries sent by this user with vendor details',
  })
  @ApiResponse({ status: 401, description: 'User JWT authentication required' })
  async getMySentEnquiries(
    @CurrentUser('userId') userId: string,
    @Query() query: QueryVendorEnquiryDto,
  ) {
    return await this.enquiryService.getUserSentEnquiries(userId, query);
  }

  // =========================================================================
  // 3. VENDOR MY ENQUIRIES (RESTRICTED BY Prime Plan receiveDirectEnquiries)
  // =========================================================================

  @UseGuards(VendorJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @Get(['my-enquiries', 'list', 'my', 'all'])
  @ApiOperation({
    summary:
      'Get vendor customer enquiries (Prime vendors get full leads; Free basic vendors see upgrade message)',
    description:
      'If vendor has Prime Plan (receiveDirectEnquiries: true), returns customer leads with userId. If vendor is on Free Basic Plan, returns locked state with upgrade message.',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns customer enquiries or upgrade prompt for Free vendors',
  })
  @ApiResponse({ status: 401, description: 'Vendor authentication required' })
  async getMyEnquiries(
    @CurrentVendor('vendorId') vendorId: string,
    @Query() query: QueryVendorEnquiryDto,
  ) {
    return await this.enquiryService.getVendorEnquiries(vendorId, query);
  }

  @UseGuards(VendorJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @Get(['my-stats', 'stats', 'summary'])
  @ApiOperation({
    summary: 'Get vendor enquiry statistics / lead counts summary',
  })
  @ApiResponse({ status: 200, description: 'Enquiry summary and lead count' })
  @ApiResponse({ status: 401, description: 'Vendor authentication required' })
  async getMyStats(@CurrentVendor('vendorId') vendorId: string) {
    return await this.enquiryService.getVendorEnquiryStats(vendorId);
  }

  @UseGuards(VendorJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @Get(['my-enquiries/:id', 'detail/:id', ':id'])
  @ApiOperation({
    summary: 'Get single customer enquiry detail (Prime Vendors Only)',
  })
  @ApiParam({ name: 'id', example: '1', description: 'Enquiry ID or enquiryId string' })
  @ApiResponse({ status: 200, description: 'Enquiry details including customer userId' })
  @ApiResponse({
    status: 403,
    description: 'Free basic vendors cannot view direct enquiry contact details',
  })
  @ApiResponse({ status: 404, description: 'Enquiry not found' })
  async getSingleEnquiry(
    @CurrentVendor('vendorId') vendorId: string,
    @Param('id') id: string,
  ) {
    return await this.enquiryService.getSingleEnquiry(vendorId, id);
  }

  @UseGuards(VendorJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @Patch([
    'my-enquiries/status/:id',
    'status/:id',
    'update-status/:id',
    'status-update/:id',
    'my-enquiries/:id/status',
  ])
  @ApiOperation({
    summary: 'Update enquiry status & internal vendor notes (Prime Vendors Only - PATCH)',
  })
  @ApiParam({ name: 'id', example: '1', description: 'Enquiry numeric ID or enquiryId string' })
  @ApiResponse({ status: 200, description: 'Enquiry status updated' })
  @ApiResponse({
    status: 403,
    description: 'Direct enquiry status management requires Prime Plan',
  })
  @ApiResponse({ status: 404, description: 'Enquiry not found' })
  async updateEnquiryStatus(
    @CurrentVendor('vendorId') vendorId: string,
    @Param('id') id: string,
    @Body() dto: UpdateVendorEnquiryStatusDto,
  ) {
    return await this.enquiryService.updateEnquiryStatus(vendorId, id, dto);
  }

  @UseGuards(VendorJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @Put([
    'my-enquiries/status/:id',
    'status/:id',
    'update-status/:id',
    'status-update/:id',
    'my-enquiries/:id/status',
  ])
  @ApiOperation({
    summary: 'Update enquiry status & internal vendor notes (Prime Vendors Only - PUT alias)',
  })
  @ApiParam({ name: 'id', example: '1', description: 'Enquiry numeric ID or enquiryId string' })
  async putEnquiryStatus(
    @CurrentVendor('vendorId') vendorId: string,
    @Param('id') id: string,
    @Body() dto: UpdateVendorEnquiryStatusDto,
  ) {
    return await this.enquiryService.updateEnquiryStatus(vendorId, id, dto);
  }


  // =========================================================================
  // 4. ADMIN ENQUIRY MANAGEMENT
  // =========================================================================

  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @Get(['admin/all', 'admin/enquiries'])
  @ApiOperation({
    summary: 'Admin: View all customer enquiries across all vendors with filters',
  })
  @ApiResponse({ status: 200, description: 'List of all vendor enquiries' })
  @ApiResponse({ status: 401, description: 'Admin authentication required' })
  async getAdminAllEnquiries(@Query() query: AdminQueryVendorEnquiryDto) {
    return await this.enquiryService.getAdminAllEnquiries(query);
  }

  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @Delete(['admin/:id', 'admin/delete/:id'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin: Delete an enquiry by ID' })
  @ApiParam({ name: 'id', example: 1, description: 'Enquiry numeric ID' })
  @ApiResponse({ status: 200, description: 'Enquiry deleted successfully' })
  @ApiResponse({ status: 401, description: 'Admin authentication required' })
  @ApiResponse({ status: 404, description: 'Enquiry not found' })
  async deleteAdminEnquiry(@Param('id', ParseIntPipe) id: number) {
    return await this.enquiryService.deleteAdminEnquiry(id);
  }
}
