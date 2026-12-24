import {
  Controller,
  Post,
  Get,
  Patch,
  Put,
  Delete,
  Body,
  Param,
  Query,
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
import { GeneralEnquiryService } from './general-enquiry.service';
import { CreateGeneralEnquiryDto } from './dto/create-general-enquiry.dto';
import { UpdateGeneralEnquiryStatusDto } from './dto/update-general-enquiry-status.dto';
import { QueryGeneralEnquiryDto } from './dto/query-general-enquiry.dto';
import { AdminJwtAuthGuard } from '../../common/guards/admin-jwt-auth.guard';
import { Public } from '../../common/decorators/public.decorator';
import { Throttle } from '@nestjs/throttler';

@ApiTags('General Enquiries')
@Controller([
  'general-enquiry',
  'general-enquiries',
  'enquiry/general',
  'contact-us',
])
export class GeneralEnquiryController {
  constructor(private readonly generalEnquiryService: GeneralEnquiryService) {}

  // =========================================================================
  // 1. PUBLIC / USER SUBMIT ENQUIRY
  // =========================================================================

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post(['submit', 'add', 'create', ''])
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Submit a new general enquiry (Public / User accessible)',
    description: 'Submits user enquiry with name, phone, email, and message.',
  })
  @ApiResponse({
    status: 201,
    description: 'General enquiry submitted successfully',
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  async create(@Body() dto: CreateGeneralEnquiryDto) {
    const data = await this.generalEnquiryService.create(dto);
    return {
      message: 'General enquiry submitted successfully.',
      data,
    };
  }

  // =========================================================================
  // 2. ADMIN: GET ALL ENQUIRIES
  // =========================================================================

  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @Get(['admin/all', 'getAll', 'all', ''])
  @ApiOperation({
    summary: 'Get all general enquiries with filters, search & status metrics (Admin Only)',
    description: 'Returns paginated general enquiries with status counts summary.',
  })
  @ApiResponse({
    status: 200,
    description: 'General enquiries retrieved successfully',
  })
  @ApiResponse({ status: 401, description: 'Admin authentication required' })
  async getAll(@Query() query: QueryGeneralEnquiryDto) {
    const result = await this.generalEnquiryService.findAll(query);
    return {
      message: 'General enquiries retrieved successfully.',
      ...result,
    };
  }

  // =========================================================================
  // 3. ADMIN: GET SINGLE ENQUIRY BY ID
  // =========================================================================

  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @Get(['admin/get/:id', 'get/:id', ':id'])
  @ApiOperation({
    summary: 'Get single general enquiry by ID or enquiryId (Admin Only)',
  })
  @ApiParam({
    name: 'id',
    example: '1',
    description: 'Numeric database ID or enquiryId string (e.g. GEN123456)',
  })
  @ApiResponse({
    status: 200,
    description: 'General enquiry details retrieved successfully',
  })
  @ApiResponse({ status: 401, description: 'Admin authentication required' })
  @ApiResponse({ status: 404, description: 'General enquiry not found' })
  async getOne(@Param('id') id: string) {
    const data = await this.generalEnquiryService.findById(id);
    return {
      message: 'General enquiry details retrieved successfully.',
      data,
    };
  }

  // =========================================================================
  // 4. ADMIN: UPDATE ENQUIRY STATUS & NOTES
  // =========================================================================

  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @Patch(['admin/status/:id', 'status/:id', 'update-status/:id', ':id/status'])
  @ApiOperation({
    summary: 'Update general enquiry status & admin notes (Admin Only - PATCH)',
  })
  @ApiParam({
    name: 'id',
    example: '1',
    description: 'Numeric database ID or enquiryId string',
  })
  @ApiResponse({
    status: 200,
    description: 'General enquiry status updated successfully',
  })
  @ApiResponse({ status: 401, description: 'Admin authentication required' })
  @ApiResponse({ status: 404, description: 'General enquiry not found' })
  async patchStatus(
    @Param('id') id: string,
    @Body() dto: UpdateGeneralEnquiryStatusDto,
  ) {
    const data = await this.generalEnquiryService.updateStatus(id, dto);
    return {
      message: 'General enquiry status updated successfully.',
      data,
    };
  }

  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @Put(['admin/status/:id', 'status/:id', 'update-status/:id', ':id/status'])
  @ApiOperation({
    summary: 'Update general enquiry status & admin notes (Admin Only - PUT alias)',
  })
  @ApiParam({
    name: 'id',
    example: '1',
    description: 'Numeric database ID or enquiryId string',
  })
  async putStatus(
    @Param('id') id: string,
    @Body() dto: UpdateGeneralEnquiryStatusDto,
  ) {
    const data = await this.generalEnquiryService.updateStatus(id, dto);
    return {
      message: 'General enquiry status updated successfully.',
      data,
    };
  }

  // =========================================================================
  // 5. ADMIN: DELETE ENQUIRY
  // =========================================================================

  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @Delete(['admin/delete/:id', 'delete/:id', ':id'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete general enquiry by ID (Admin Only)',
  })
  @ApiParam({
    name: 'id',
    example: '1',
    description: 'Numeric database ID or enquiryId string',
  })
  @ApiResponse({
    status: 200,
    description: 'General enquiry deleted successfully',
  })
  @ApiResponse({ status: 401, description: 'Admin authentication required' })
  @ApiResponse({ status: 404, description: 'General enquiry not found' })
  async remove(@Param('id') id: string) {
    return await this.generalEnquiryService.remove(id);
  }
}
