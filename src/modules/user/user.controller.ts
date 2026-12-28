import {
  Controller,
  Post,
  Body,
  Get,
  Patch,
  Delete,
  Param,
  Query,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiConsumes,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { FileInterceptor } from '@nestjs/platform-express';
import { UserService } from './user.service';
import { RegisterUserDto } from './dto/register-user.dto';
import { LoginUserDto } from './dto/login-user.dto';
import { LoginOtpDto } from './dto/login-otp.dto';
import { VerifyLoginOtpDto } from './dto/verify-login-otp.dto';
import { ChangeUserPasswordDto } from './dto/change-user-password.dto';
import { ForgotPasswordUserDto } from './dto/forgot-password-user.dto';
import { VerifyForgotPasswordOtpDto } from './dto/verify-forgot-password-otp.dto';
import { ResetPasswordUserDto } from './dto/reset-password-user.dto';
import { ReportUserDto } from './dto/report-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateProfileStatusDto } from './dto/update-profile-status.dto';
import { UserQueryDto } from './dto/user-query.dto';
import { UserJwtAuthGuard } from '../../common/guards/user-jwt-auth.guard';
import { UserOrAdminJwtAuthGuard } from '../../common/guards/user-or-admin-jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { UserGender } from '../../common/enums/user-gender.enum';
import { User } from './entities/user.entity';
import { IMAGE_UPLOAD_OPTIONS } from '../../common/utils/file-upload.util';

@ApiTags('User Matrimonial API')
@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  // ---------------- AUTHENTICATION & REGISTRATION ---------------- //

  @Public()
  @Post('userRegistration')
  @ApiOperation({ summary: 'Register a new matrimonial user' })
  @ApiResponse({ status: 201, description: 'Registration successful' })
  @ApiResponse({ status: 409, description: 'Phone number already registered' })
  register(@Body() dto: RegisterUserDto) {
    return this.userService.register(dto);
  }

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Register a new matrimonial user (alias)' })
  registerAlias(@Body() dto: RegisterUserDto) {
    return this.userService.register(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'User login with phone & password' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  login(@Body() dto: LoginUserDto) {
    return this.userService.login(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('loginOtp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send login OTP to phone' })
  @ApiResponse({ status: 200, description: 'OTP sent successfully' })
  loginOtp(@Body() dto: LoginOtpDto) {
    return this.userService.loginOtp(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('verifyLoginOtp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify login OTP and get access token' })
  @ApiResponse({ status: 200, description: 'OTP verified successfully' })
  verifyLoginOtp(@Body() dto: VerifyLoginOtpDto) {
    return this.userService.verifyLoginOtp(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post(['forgot-password', 'forgotPassword'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send forgot password OTP to registered mobile number' })
  @ApiResponse({ status: 200, description: 'Reset password OTP sent' })
  forgotPassword(@Body() dto: ForgotPasswordUserDto) {
    return this.userService.forgotPassword(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post(['verify-forgot-password-otp', 'verifyForgotPasswordOtp'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify forgot password OTP before setting new password' })
  @ApiResponse({ status: 200, description: 'OTP verified successfully' })
  verifyForgotPasswordOtp(@Body() dto: VerifyForgotPasswordOtpDto) {
    return this.userService.verifyForgotPasswordOtp(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post(['reset-password', 'resetPassword'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset user password using OTP, newPassword & confirmPassword' })
  @ApiResponse({ status: 200, description: 'Password reset successfully' })
  resetPassword(@Body() dto: ResetPasswordUserDto) {
    return this.userService.resetPassword(dto);
  }

  // ---------------- PROFILE & PASSWORD ---------------- //

  @UseGuards(UserOrAdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @ApiBearerAuth('user-jwt')
  @Get('get/:id')
  @ApiOperation({ summary: 'Get user profile by ID or userId (Admin & User accessible)' })
  @ApiResponse({ status: 200, description: 'User retrieved successfully' })
  getProfile(@Param('id') id: string, @Req() req: any) {
    return this.userService.getProfile(id, {
      actorType: req.authActorType,
      userId: req.user?.userId,
    });
  }

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Post('changePassword')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Change current user password' })
  @ApiResponse({ status: 200, description: 'Password changed successfully' })
  changePassword(
    @CurrentUser('userId') userId: string,
    @Body() dto: ChangeUserPasswordDto,
  ) {
    return this.userService.changePassword(userId, dto);
  }

  // ---------------- USER DIRECTORY & UPDATES ---------------- //

  @UseGuards(UserOrAdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @ApiBearerAuth('user-jwt')
  @Get('getAll')
  @ApiOperation({ summary: 'Get all active users with pagination (Admin & User accessible)' })
  @ApiResponse({ status: 200, description: 'Users retrieved successfully' })
  getUsers(@Query() query: UserQueryDto, @Req() req: any) {
    return this.userService.getUsers(query, {
      actorType: req.authActorType,
      userId: req.user?.userId,
    });
  }

  // ---------------- 1. MALE / GROOMS ONLY PROFILES API ---------------- //

  @UseGuards(UserOrAdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @ApiBearerAuth('user-jwt')
  @Get(['males', 'male-profiles', 'grooms', 'male'])
  @ApiOperation({
    summary: 'Get all Male / Groom matrimonial profiles (Admin & User accessible)',
    description: 'Returns only male matrimonial users with optional pagination, search and filters.',
  })
  @ApiResponse({ status: 200, description: 'Male profiles retrieved successfully' })
  getMaleUsers(@Query() query: UserQueryDto, @Req() req: any) {
    return this.userService.getUsersByGender(UserGender.MALE, query, {
      actorType: req?.authActorType,
      userId: req?.user?.userId,
    });
  }

  // ---------------- 2. FEMALE / BRIDES ONLY PROFILES API ---------------- //

  @UseGuards(UserOrAdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @ApiBearerAuth('user-jwt')
  @Get(['females', 'female-profiles', 'brides', 'female'])
  @ApiOperation({
    summary: 'Get all Female / Bride matrimonial profiles (Admin & User accessible)',
    description: 'Returns only female matrimonial users with optional pagination, search and filters.',
  })
  @ApiResponse({ status: 200, description: 'Female profiles retrieved successfully' })
  getFemaleUsers(@Query() query: UserQueryDto, @Req() req: any) {
    return this.userService.getUsersByGender(UserGender.FEMALE, query, {
      actorType: req?.authActorType,
      userId: req?.user?.userId,
    });
  }

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Patch(['update', 'edit'])
  @UseInterceptors(FileInterceptor('file', IMAGE_UPLOAD_OPTIONS))
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiOperation({ summary: 'Update logged-in user profile & upload photo to Cloudinary' })
  @ApiResponse({ status: 200, description: 'Profile updated successfully' })
  updateUser(
    @CurrentUser('userId') userId: string,
    @Body() body: UpdateUserDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.userService.updateUser(userId, body, file?.buffer);
  }

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Patch(['update/:id', 'edit/:id'])
  @UseInterceptors(FileInterceptor('file', IMAGE_UPLOAD_OPTIONS))
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiOperation({ summary: 'Update user profile by ID or userId' })
  @ApiResponse({ status: 200, description: 'Profile updated successfully' })
  updateUserById(
    @Param('id') id: string,
    @Body() body: UpdateUserDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.userService.updateUser(id, body, file?.buffer);
  }

  @UseGuards(UserOrAdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @ApiBearerAuth('user-jwt')
  @Patch('verifyProfile/:id')
  @ApiOperation({ summary: 'Update user profile status (Admin & User accessible)' })
  @ApiResponse({ status: 200, description: 'Profile status updated successfully' })
  updateProfileStatus(
    @Param('id') id: string,
    @Body() dto: UpdateProfileStatusDto,
  ) {
    return this.userService.updateProfileStatus(id, dto.profile_status);
  }

  // ---------------- BLOCK & REPORT USER (PREMIUM / LUXOR) ---------------- //

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Post('block/:targetUserId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Block a matrimonial user (Premium & Luxor plans only)' })
  @ApiResponse({ status: 200, description: 'User blocked successfully' })
  @ApiResponse({ status: 403, description: 'Upgrade required (Premium/Luxor only)' })
  blockUser(
    @CurrentUser('userId') userId: string,
    @Param('targetUserId') targetUserId: string,
  ) {
    return this.userService.blockUser(userId, targetUserId);
  }

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Delete('unblock/:targetUserId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Unblock a previously blocked user' })
  unblockUser(
    @CurrentUser('userId') userId: string,
    @Param('targetUserId') targetUserId: string,
  ) {
    return this.userService.unblockUser(userId, targetUserId);
  }

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Post('unblock/:targetUserId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Unblock a previously blocked user (POST alias)' })
  unblockUserPost(
    @CurrentUser('userId') userId: string,
    @Param('targetUserId') targetUserId: string,
  ) {
    return this.userService.unblockUser(userId, targetUserId);
  }

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Get('blocked')
  @ApiOperation({ summary: 'Get list of users blocked by logged-in user' })
  getBlockedUsers(@CurrentUser('userId') userId: string) {
    return this.userService.getBlockedUsers(userId);
  }

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Post('report/:targetUserId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Report a matrimonial user (Premium & Luxor plans only)' })
  @ApiResponse({ status: 200, description: 'User reported successfully' })
  @ApiResponse({ status: 403, description: 'Upgrade required (Premium/Luxor only)' })
  reportUser(
    @CurrentUser('userId') userId: string,
    @Param('targetUserId') targetUserId: string,
    @Body() dto: ReportUserDto,
  ) {
    return this.userService.reportUser(userId, targetUserId, dto);
  }
}
