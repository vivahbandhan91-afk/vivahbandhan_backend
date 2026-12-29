import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { LoanEnquiryService } from './loan-enquiry.service';
import { CreateLoanEnquiryDto } from './dto/create-loan-enquiry.dto';
import { UpdateLoanEnquiryDto } from './dto/update-loan-enquiry.dto';
import { UpdateLoanStatusDto } from './dto/update-loan-status.dto';
import { QueryLoanEnquiryDto } from './dto/query-loan-enquiry.dto';
import { UserJwtAuthGuard } from '../../common/guards/user-jwt-auth.guard';
import { UserOrAdminJwtAuthGuard } from '../../common/guards/user-or-admin-jwt-auth.guard';
import { AdminJwtAuthGuard } from '../../common/guards/admin-jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Throttle } from '@nestjs/throttler';

@ApiTags('Loan Enquiries')
@Controller(['loan/enquiries', 'loan/enquiry'])
export class LoanEnquiryController {
  constructor(private readonly loanService: LoanEnquiryService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('add')
  @ApiOperation({ summary: 'Submit a new loan enquiry (Public)' })
  @ApiResponse({ status: 201, description: 'Loan enquiry submitted successfully' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  async create(@Body() dto: CreateLoanEnquiryDto, @Req() req: any) {
    const data = await this.loanService.create(dto, req?.headers?.authorization);
    return {
      message: 'Loan enquiry submitted successfully.',
      data,
    };
  }

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Get(['my-enquiries', 'my', 'mine'])
  @ApiOperation({
    summary: 'Get loan enquiries submitted by the logged-in user (synced with Admin status updates)',
  })
  @ApiResponse({ status: 200, description: 'User loan enquiries retrieved successfully' })
  async getMyLoanEnquiries(
    @CurrentUser('userId') userId: string,
    @Query() query: QueryLoanEnquiryDto,
  ) {
    const result = await this.loanService.findMyEnquiries(userId, query);
    return {
      message: 'My loan enquiries retrieved successfully.',
      data: result,
    };
  }

  @UseGuards(UserOrAdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @ApiBearerAuth('user-jwt')
  @Get('getAll')
  @ApiOperation({
    summary: 'Get all loan enquiries with pagination & status summary (Admin sees all; User sees own)',
  })
  @ApiResponse({ status: 200, description: 'Loan enquiries retrieved successfully' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  async getAll(@Query() query: QueryLoanEnquiryDto, @Req() req: any) {
    if (req?.authActorType === 'user' && req?.user?.userId) {
      const result = await this.loanService.findMyEnquiries(req.user.userId, query);
      return {
        message: 'Loan enquiries retrieved successfully.',
        data: result,
      };
    }
    const result = await this.loanService.findAll(query);
    return {
      message: 'Loan enquiries retrieved successfully.',
      data: result,
    };
  }

  @UseGuards(UserOrAdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @ApiBearerAuth('user-jwt')
  @Get('get/:loanId')
  @ApiOperation({ summary: 'Get single loan enquiry details by loanId (Admin & User accessible)' })
  @ApiResponse({ status: 200, description: 'Loan enquiry details retrieved successfully' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiResponse({ status: 404, description: 'Loan enquiry not found' })
  async getOne(@Param('loanId') loanId: string) {
    const data = await this.loanService.findByLoanId(loanId);
    return {
      message: 'Loan enquiry details retrieved successfully.',
      data,
    };
  }

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Patch('update/:loanId')
  @ApiOperation({ summary: 'Update loan enquiry details by loanId (User Only)' })
  @ApiResponse({ status: 200, description: 'Loan enquiry updated successfully' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiResponse({ status: 404, description: 'Loan enquiry not found' })
  async update(
    @Param('loanId') loanId: string,
    @Body() dto: UpdateLoanEnquiryDto,
  ) {
    const data = await this.loanService.update(loanId, dto);
    return {
      message: 'Loan enquiry updated successfully.',
      data,
    };
  }

  @UseGuards(UserOrAdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @ApiBearerAuth('user-jwt')
  @Patch('updateStatus/:loanId')
  @ApiOperation({ summary: 'Update loan enquiry status by loanId (Admin & User accessible)' })
  @ApiResponse({ status: 200, description: 'Loan enquiry status updated successfully' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiResponse({ status: 404, description: 'Loan enquiry not found' })
  async updateStatus(
    @Param('loanId') loanId: string,
    @Body() dto: UpdateLoanStatusDto,
  ) {
    const data = await this.loanService.updateStatus(loanId, dto.status);
    return {
      message: 'Loan enquiry status updated successfully.',
      data,
    };
  }

  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @Delete('delete/:loanId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete loan enquiry by loanId (Admin Only)' })
  @ApiResponse({ status: 200, description: 'Loan enquiry deleted successfully' })
  @ApiResponse({ status: 401, description: 'Admin authentication required' })
  @ApiResponse({ status: 404, description: 'Loan enquiry not found' })
  async delete(@Param('loanId') loanId: string) {
    await this.loanService.remove(loanId);
    return {
      message: 'Loan enquiry deleted successfully.',
    };
  }
}
