import {
  Controller,
  Post,
  Body,
  Get,
  Put,
  Patch,
  Delete,
  Param,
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
import { AdminService } from './admin.service';
import { AdminLoginDto } from './dto/admin-login.dto';
import { CreateAdminDto } from './dto/create-admin.dto';
import { UpdateAdminDto } from './dto/update-admin.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { RestorePasswordDto } from './dto/restore-password.dto';
import { AdminJwtAuthGuard } from '../../common/guards/admin-jwt-auth.guard';
import { AdminRolesGuard } from '../../common/guards/admin-roles.guard';
import { AdminRoles } from '../../common/decorators/admin-roles.decorator';
import { CurrentAdmin } from '../../common/decorators/current-admin.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AdminRole } from '../../common/enums/admin-role.enum';
import { Admin } from './entities/admin.entity';

@ApiTags('Admin Authentication & Management')
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  // ---------------- AUTHENTICATION ENDPOINTS ---------------- //

  @Public()
  @Post('auth/register')
  @ApiOperation({ summary: 'Admin registration (Public)' })
  @ApiResponse({ status: 201, description: 'Admin registered successfully' })
  @ApiResponse({ status: 409, description: 'Email already exists' })
  register(@Body() dto: CreateAdminDto) {
    return this.adminService.register(dto);
  }

  @Public()
  @Post('auth/login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin login' })
  @ApiResponse({ status: 200, description: 'Admin logged in successfully' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  login(@Body() dto: AdminLoginDto) {
    return this.adminService.login(dto);
  }

  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @Get('auth/profile')
  @ApiOperation({ summary: 'Get current authenticated admin profile' })
  @ApiResponse({ status: 200, description: 'Admin profile returned' })
  getProfile(@CurrentAdmin() admin: Admin) {
    return this.adminService.getProfile(admin.id);
  }

  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @Patch('auth/change-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Change current admin password (PATCH)' })
  @ApiResponse({ status: 200, description: 'Password changed successfully' })
  changePassword(
    @CurrentAdmin('id') adminId: string,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.adminService.changePassword(adminId, dto);
  }

  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @Post('auth/change-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Change current admin password (POST alias)' })
  postChangePassword(
    @CurrentAdmin('id') adminId: string,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.adminService.changePassword(adminId, dto);
  }

  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @Put('auth/change-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Change current admin password (PUT alias)' })
  putChangePassword(
    @CurrentAdmin('id') adminId: string,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.adminService.changePassword(adminId, dto);
  }

  @Public()
  @Post('auth/forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request password reset OTP via email (POST)' })
  @ApiResponse({ status: 200, description: 'OTP sent to email' })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.adminService.forgotPassword(dto);
  }

  @Public()
  @Patch('auth/forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request password reset OTP via email (PATCH alias)' })
  @ApiResponse({ status: 200, description: 'OTP sent to email' })
  patchForgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.adminService.forgotPassword(dto);
  }

  @Public()
  @Put('auth/forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request password reset OTP via email (PUT alias)' })
  @ApiResponse({ status: 200, description: 'OTP sent to email' })
  putForgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.adminService.forgotPassword(dto);
  }

  @Public()
  @Post('auth/restore-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restore / reset password using OTP (POST)' })
  @ApiResponse({ status: 200, description: 'Password restored successfully' })
  restorePassword(@Body() dto: RestorePasswordDto) {
    return this.adminService.restorePassword(dto);
  }

  @Public()
  @Patch('auth/restore-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restore / reset password using OTP (PATCH alias)' })
  @ApiResponse({ status: 200, description: 'Password restored successfully' })
  patchRestorePassword(@Body() dto: RestorePasswordDto) {
    return this.adminService.restorePassword(dto);
  }

  @Public()
  @Put('auth/restore-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restore / reset password using OTP (PUT alias)' })
  @ApiResponse({ status: 200, description: 'Password restored successfully' })
  putRestorePassword(@Body() dto: RestorePasswordDto) {
    return this.adminService.restorePassword(dto);
  }

  @Public()
  @Post('auth/reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password using OTP (POST alias)' })
  resetPassword(@Body() dto: RestorePasswordDto) {
    return this.adminService.restorePassword(dto);
  }

  @Public()
  @Patch('auth/reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password using OTP (PATCH alias)' })
  patchResetPassword(@Body() dto: RestorePasswordDto) {
    return this.adminService.restorePassword(dto);
  }

  @Public()
  @Put('auth/reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password using OTP (PUT alias)' })
  putResetPassword(@Body() dto: RestorePasswordDto) {
    return this.adminService.restorePassword(dto);
  }

  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @Get('all')
  @ApiOperation({ summary: 'Get all administrators' })
  @ApiResponse({ status: 200, description: 'All admins list returned' })
  getAllAdmins() {
    return this.adminService.findAllAdmins();
  }

  // ---------------- ADMIN MANAGEMENT (CRUD) ---------------- //

  @UseGuards(AdminJwtAuthGuard, AdminRolesGuard)
  @AdminRoles(AdminRole.SUPER_ADMIN)
  @ApiBearerAuth('admin-jwt')
  @Post(['management', 'add', 'create'])
  @ApiOperation({ summary: 'Create new administrator (Super Admin only)' })
  @ApiResponse({ status: 201, description: 'Admin created successfully' })
  createAdmin(@Body() dto: CreateAdminDto) {
    return this.adminService.createAdmin(dto);
  }

  @UseGuards(AdminJwtAuthGuard, AdminRolesGuard)
  @AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.ADMIN)
  @ApiBearerAuth('admin-jwt')
  @Get(['management', 'all', 'list'])
  @ApiOperation({ summary: 'List all administrators (Super Admin & Admin)' })
  @ApiResponse({ status: 200, description: 'Admins list returned' })
  findAllAdmins() {
    return this.adminService.findAllAdmins();
  }

  @UseGuards(AdminJwtAuthGuard, AdminRolesGuard)
  @AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.ADMIN)
  @ApiBearerAuth('admin-jwt')
  @Get(['management/:id', 'get/:id', ':id'])
  @ApiOperation({ summary: 'Get administrator by ID' })
  @ApiResponse({ status: 200, description: 'Admin details returned' })
  findAdminById(@Param('id') id: string) {
    return this.adminService.findById(id);
  }

  @UseGuards(AdminJwtAuthGuard, AdminRolesGuard)
  @AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.ADMIN)
  @ApiBearerAuth('admin-jwt')
  @Patch(['management/:id', 'update/:id', ':id'])
  @ApiOperation({ summary: 'Update administrator (Super Admin & Admin - PATCH)' })
  @ApiResponse({ status: 200, description: 'Admin updated successfully' })
  updateAdmin(@Param('id') id: string, @Body() dto: UpdateAdminDto) {
    return this.adminService.updateAdmin(id, dto);
  }

  @UseGuards(AdminJwtAuthGuard, AdminRolesGuard)
  @AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.ADMIN)
  @ApiBearerAuth('admin-jwt')
  @Put(['management/:id', 'update/:id', ':id'])
  @ApiOperation({ summary: 'Update administrator (Super Admin & Admin - PUT)' })
  @ApiResponse({ status: 200, description: 'Admin updated successfully' })
  putAdmin(@Param('id') id: string, @Body() dto: UpdateAdminDto) {
    return this.adminService.updateAdmin(id, dto);
  }

  @UseGuards(AdminJwtAuthGuard, AdminRolesGuard)
  @AdminRoles(AdminRole.SUPER_ADMIN)
  @ApiBearerAuth('admin-jwt')
  @Delete(['management/:id', 'delete/:id', ':id'])
  @ApiOperation({ summary: 'Delete administrator (Super Admin only)' })
  @ApiResponse({ status: 200, description: 'Admin deleted successfully' })
  deleteAdmin(
    @Param('id') id: string,
    @CurrentAdmin('id') currentAdminId: string,
  ) {
    return this.adminService.deleteAdmin(id, currentAdminId);
  }
}
