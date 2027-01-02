import {
  BadRequestException,
  Controller,
  Post,
  Body,
  Get,
  Patch,
  Put,
  Delete,
  Param,
  Query,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
  UseInterceptors,
  UploadedFile,
  UploadedFiles,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiConsumes,
  ApiBody,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import {
  FileInterceptor,
  FilesInterceptor,
  FileFieldsInterceptor,
} from '@nestjs/platform-express';
import { VendorService } from './vendor.service';
import { RegisterVendorDto } from './dto/register-vendor.dto';
import { LoginVendorDto } from './dto/login-vendor.dto';
import { LoginVendorOtpDto } from './dto/login-vendor-otp.dto';
import { VerifyVendorOtpDto } from './dto/verify-vendor-otp.dto';
import { ForgotPasswordVendorDto } from './dto/forgot-password-vendor.dto';
import { VerifyForgotPasswordVendorDto } from './dto/verify-forgot-password-vendor.dto';
import { ResetPasswordVendorDto } from './dto/reset-password-vendor.dto';
import { ChangeVendorPasswordDto } from './dto/change-vendor-password.dto';
import { UpdateVendorDto } from './dto/update-vendor.dto';
import { UpdateVendorStatusDto } from './dto/update-vendor-status.dto';
import { VendorQueryDto } from './dto/vendor-query.dto';
import { RateVendorDto } from './dto/rate-vendor.dto';
import { VendorRatingQueryDto } from './dto/vendor-rating-query.dto';
import { VendorBusinessType } from '../../common/enums/vendor-business-type.enum';
import { VendorJwtAuthGuard } from '../../common/guards/vendor-jwt-auth.guard';
import { VendorOrAdminJwtAuthGuard } from '../../common/guards/vendor-or-admin-jwt-auth.guard';
import { UserJwtAuthGuard } from '../../common/guards/user-jwt-auth.guard';
import { AdminJwtAuthGuard } from '../../common/guards/admin-jwt-auth.guard';
import { CurrentVendor } from '../../common/decorators/current-vendor.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Throttle } from '@nestjs/throttler';
import {
  IMAGE_UPLOAD_OPTIONS,
  PDF_UPLOAD_OPTIONS,
  VENDOR_MULTI_UPLOAD_OPTIONS,
} from '../../common/utils/file-upload.util';

@ApiTags('Vendor Management & Auth API')
@Controller('vendor')
export class VendorController {
  constructor(private readonly vendorService: VendorService) {}

  // ---------------- PUBLIC AUTHENTICATION & REGISTRATION ---------------- //

  @Public()
  @Post(['register', 'vendorRegistration'])
  @ApiOperation({ summary: 'Register a new vendor' })
  @ApiResponse({ status: 201, description: 'Vendor registration successful' })
  @ApiResponse({ status: 409, description: 'Phone number already registered for this business type' })
  register(@Body() dto: RegisterVendorDto) {
    return this.vendorService.register(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Vendor login with phone & password' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({ status: 401, description: 'Invalid phone or password' })
  login(@Body() dto: LoginVendorDto) {
    return this.vendorService.login(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post(['login/mobile', 'loginOtp'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send login OTP to vendor phone number' })
  @ApiResponse({ status: 200, description: 'OTP sent successfully' })
  loginOtp(@Body() dto: LoginVendorOtpDto) {
    return this.vendorService.loginOtp(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post(['verify-otp', 'verifyLoginOtp'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify vendor login OTP and get access token' })
  @ApiResponse({ status: 200, description: 'OTP verified successfully' })
  verifyOtp(@Body() dto: VerifyVendorOtpDto) {
    return this.vendorService.verifyLoginOtp(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post(['forgot-password', 'forgotPassword'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send OTP to reset forgotten vendor password' })
  @ApiResponse({ status: 200, description: 'Reset password OTP sent' })
  forgotPassword(@Body() dto: ForgotPasswordVendorDto) {
    return this.vendorService.forgotPassword(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post(['verify-forgot-password-otp', 'verifyForgotPasswordOtp'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify forgot password OTP before setting new password' })
  @ApiResponse({ status: 200, description: 'OTP verified successfully' })
  verifyForgotPasswordOtp(@Body() dto: VerifyForgotPasswordVendorDto) {
    return this.vendorService.verifyForgotPasswordOtp(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post(['reset-password', 'resetPassword'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset vendor password using OTP, newPassword & confirmPassword' })
  @ApiResponse({ status: 200, description: 'Password reset successfully' })
  resetPassword(@Body() dto: ResetPasswordVendorDto) {
    return this.vendorService.resetPassword(dto);
  }

  // ---------------- AUTHENTICATED VENDOR PROFILE & IMAGE UPLOAD ---------------- //

  @UseGuards(VendorJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @Get(['profile', 'me'])
  @ApiOperation({ summary: 'Get logged-in vendor profile details' })
  @ApiResponse({ status: 200, description: 'Vendor profile retrieved successfully' })
  getProfile(@CurrentVendor('vendorId') vendorId: string) {
    return this.vendorService.getProfile(vendorId);
  }

  @UseGuards(VendorJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @Post(['profile-image', 'profileImage', 'upload-image', 'uploadImage', 'uploadProfileImage'])
  @UseInterceptors(FileInterceptor('file', IMAGE_UPLOAD_OPTIONS))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload / update logged-in vendor profile image (POST)' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Profile image file (JPG, PNG, WebP)',
        },
      },
      required: ['file'],
    },
  })
  @ApiResponse({ status: 200, description: 'Profile image uploaded successfully' })
  uploadProfileImage(
    @CurrentVendor('vendorId') vendorId: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException('Please provide an image file under the "file" field');
    }
    return this.vendorService.uploadProfileImage(vendorId, file.buffer);
  }

  @UseGuards(VendorJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @Patch(['profile-image', 'profileImage', 'upload-image', 'uploadImage', 'uploadProfileImage'])
  @UseInterceptors(FileInterceptor('file', IMAGE_UPLOAD_OPTIONS))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload / update logged-in vendor profile image (PATCH alias)' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Profile image file (JPG, PNG, WebP)',
        },
      },
      required: ['file'],
    },
  })
  @ApiResponse({ status: 200, description: 'Profile image uploaded successfully' })
  patchProfileImage(
    @CurrentVendor('vendorId') vendorId: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException('Please provide an image file under the "file" field');
    }
    return this.vendorService.uploadProfileImage(vendorId, file.buffer);
  }

  @UseGuards(VendorJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @Post(['id-document', 'idVerificationDocument', 'upload-id-document', 'uploadIdDocument'])
  @UseInterceptors(FileInterceptor('file', PDF_UPLOAD_OPTIONS))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload / update logged-in vendor ID Verification Document' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'ID Verification Document file (JPG, PNG, PDF)',
        },
      },
      required: ['file'],
    },
  })
  @ApiResponse({ status: 200, description: 'ID document uploaded successfully' })
  uploadIdDocument(
    @CurrentVendor('vendorId') vendorId: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException('Please provide a document file under the "file" field');
    }
    return this.vendorService.uploadIdDocument(vendorId, file.buffer);
  }

  // ---------------- VENDOR 8-PICTURE GALLERY UPLOAD ---------------- //

  @UseGuards(VendorJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @Post(['gallery-images', 'gallery', 'upload-gallery', 'photos', 'upload-photos', 'images'])
  @UseInterceptors(FilesInterceptor('files', 8, IMAGE_UPLOAD_OPTIONS))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Upload up to 8 gallery / portfolio pictures for logged-in vendor',
    description:
      'Upload up to 8 image files at once under the "files" multipart field. Pass query/body "replace=true" to replace existing gallery.',
  })
  @ApiQuery({
    name: 'replace',
    required: false,
    type: Boolean,
    description: 'Set to true to replace all existing images instead of appending (default: false)',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        files: {
          type: 'array',
          items: {
            type: 'string',
            format: 'binary',
          },
          description: 'Up to 8 image files (JPG, PNG, WebP)',
        },
        replace: {
          type: 'boolean',
          description: 'Set to true to replace existing photos',
          default: false,
        },
      },
      required: ['files'],
    },
  })
  @ApiResponse({ status: 200, description: 'Images uploaded successfully' })
  uploadGalleryImages(
    @CurrentVendor('vendorId') vendorId: string,
    @UploadedFiles() files: Express.Multer.File[],
    @Query('replace') queryReplace?: string,
    @Body('replace') bodyReplace?: any,
  ) {
    const replace = queryReplace === 'true' || bodyReplace === true || bodyReplace === 'true';
    return this.vendorService.uploadGalleryImages(vendorId, files, replace);
  }

  @UseGuards(VendorJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @Patch(['gallery-images', 'gallery', 'upload-gallery', 'photos', 'upload-photos', 'images'])
  @UseInterceptors(FilesInterceptor('files', 8, IMAGE_UPLOAD_OPTIONS))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload up to 8 gallery pictures for logged-in vendor (PATCH alias)' })
  patchGalleryImages(
    @CurrentVendor('vendorId') vendorId: string,
    @UploadedFiles() files: Express.Multer.File[],
    @Query('replace') queryReplace?: string,
    @Body('replace') bodyReplace?: any,
  ) {
    const replace = queryReplace === 'true' || bodyReplace === true || bodyReplace === 'true';
    return this.vendorService.uploadGalleryImages(vendorId, files, replace);
  }

  @UseGuards(VendorJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @Delete(['gallery-images', 'gallery', 'photos'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a single picture or all pictures from vendor gallery' })
  @ApiQuery({
    name: 'imageUrl',
    required: false,
    type: String,
    description: 'Specific image URL to delete (if omitted, clears all gallery pictures)',
  })
  deleteGalleryImage(
    @CurrentVendor('vendorId') vendorId: string,
    @Query('imageUrl') queryImageUrl?: string,
    @Body('imageUrl') bodyImageUrl?: string,
  ) {
    return this.vendorService.deleteGalleryImage(vendorId, queryImageUrl || bodyImageUrl);
  }

  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @Post(['admin/gallery-images/:vendorId', ':vendorId/gallery-images'])
  @UseInterceptors(FilesInterceptor('files', 8, IMAGE_UPLOAD_OPTIONS))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload up to 8 gallery pictures for a vendor by ID (Admin Only)' })
  uploadVendorGalleryImagesByAdmin(
    @Param('vendorId') vendorId: string,
    @UploadedFiles() files: Express.Multer.File[],
    @Query('replace') queryReplace?: string,
    @Body('replace') bodyReplace?: any,
  ) {
    const replace = queryReplace === 'true' || bodyReplace === true || bodyReplace === 'true';
    return this.vendorService.uploadGalleryImages(vendorId, files, replace);
  }

  @UseGuards(VendorJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @Patch(['update', 'edit', 'profile'])
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'file', maxCount: 1 },
        { name: 'profileImage', maxCount: 1 },
        { name: 'idDocument', maxCount: 1 },
        { name: 'idVerificationDocument', maxCount: 1 },
        { name: 'idFile', maxCount: 1 },
        { name: 'galleryImages', maxCount: 8 },
        { name: 'galleryFiles', maxCount: 8 },
        { name: 'photos', maxCount: 8 },
      ],
      VENDOR_MULTI_UPLOAD_OPTIONS,
    ),
  )
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiOperation({ summary: 'Update logged-in vendor details, profile image & ID document' })
  @ApiResponse({ status: 200, description: 'Profile updated successfully' })
  updateProfile(
    @CurrentVendor('vendorId') vendorId: string,
    @Body() dto: UpdateVendorDto,
    @UploadedFiles()
    files?: {
      file?: Express.Multer.File[];
      profileImage?: Express.Multer.File[];
      idDocument?: Express.Multer.File[];
      idVerificationDocument?: Express.Multer.File[];
      idFile?: Express.Multer.File[];
      galleryImages?: Express.Multer.File[];
      galleryFiles?: Express.Multer.File[];
      photos?: Express.Multer.File[];
    },
  ) {
    const profileImgBuffer = files?.file?.[0]?.buffer || files?.profileImage?.[0]?.buffer;
    const idDocBuffer =
      files?.idDocument?.[0]?.buffer ||
      files?.idVerificationDocument?.[0]?.buffer ||
      files?.idFile?.[0]?.buffer;
    const galleryFiles =
      files?.galleryImages || files?.galleryFiles || files?.photos;
    return this.vendorService.updateVendor(
      vendorId,
      dto,
      profileImgBuffer,
      idDocBuffer,
      galleryFiles,
    );
  }

  @UseGuards(VendorOrAdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @ApiBearerAuth('vendor-jwt')
  @Post(['profile-image/:vendorId', 'profileImage/:vendorId', 'upload-image/:vendorId', 'uploadImage/:vendorId'])
  @UseInterceptors(FileInterceptor('file', IMAGE_UPLOAD_OPTIONS))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload / update vendor profile image by vendorId (Admin & Vendor)' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Profile image file (JPG, PNG, WebP)',
        },
      },
      required: ['file'],
    },
  })
  @ApiResponse({ status: 200, description: 'Profile image uploaded successfully' })
  uploadProfileImageById(
    @Param('vendorId') vendorId: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException('Please provide an image file under the "file" field');
    }
    return this.vendorService.uploadProfileImage(vendorId, file.buffer);
  }

  @UseGuards(VendorOrAdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @ApiBearerAuth('vendor-jwt')
  @Post(['id-document/:vendorId', 'idVerificationDocument/:vendorId', 'upload-id-document/:vendorId'])
  @UseInterceptors(FileInterceptor('file', PDF_UPLOAD_OPTIONS))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload / update vendor ID verification document by vendorId (Admin & Vendor)' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'ID verification document file (JPG, PNG, PDF)',
        },
      },
      required: ['file'],
    },
  })
  @ApiResponse({ status: 200, description: 'ID document uploaded successfully' })
  uploadIdDocumentById(
    @Param('vendorId') vendorId: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException('Please provide a document file under the "file" field');
    }
    return this.vendorService.uploadIdDocument(vendorId, file.buffer);
  }

  @UseGuards(VendorJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @Patch(['update/:vendorId', 'edit/:vendorId'])
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'file', maxCount: 1 },
        { name: 'profileImage', maxCount: 1 },
        { name: 'idDocument', maxCount: 1 },
        { name: 'idVerificationDocument', maxCount: 1 },
        { name: 'idFile', maxCount: 1 },
        { name: 'galleryImages', maxCount: 8 },
        { name: 'galleryFiles', maxCount: 8 },
        { name: 'photos', maxCount: 8 },
      ],
      VENDOR_MULTI_UPLOAD_OPTIONS,
    ),
  )
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiOperation({ summary: 'Update vendor profile by vendorId' })
  @ApiResponse({ status: 200, description: 'Profile updated successfully' })
  updateVendorById(
    @Param('vendorId') vendorId: string,
    @Body() dto: UpdateVendorDto,
    @UploadedFiles()
    files?: {
      file?: Express.Multer.File[];
      profileImage?: Express.Multer.File[];
      idDocument?: Express.Multer.File[];
      idVerificationDocument?: Express.Multer.File[];
      idFile?: Express.Multer.File[];
      galleryImages?: Express.Multer.File[];
      galleryFiles?: Express.Multer.File[];
      photos?: Express.Multer.File[];
    },
  ) {
    const profileImgBuffer = files?.file?.[0]?.buffer || files?.profileImage?.[0]?.buffer;
    const idDocBuffer =
      files?.idDocument?.[0]?.buffer ||
      files?.idVerificationDocument?.[0]?.buffer ||
      files?.idFile?.[0]?.buffer;
    const galleryFiles =
      files?.galleryImages || files?.galleryFiles || files?.photos;
    return this.vendorService.updateVendor(
      vendorId,
      dto,
      profileImgBuffer,
      idDocBuffer,
      galleryFiles,
    );
  }

  @UseGuards(VendorJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @Post(['change-password', 'changePassword'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Change logged-in vendor password (currentPassword & newPassword)' })
  @ApiResponse({ status: 200, description: 'Password updated successfully' })
  changePassword(
    @CurrentVendor('vendorId') vendorId: string,
    @Body() dto: ChangeVendorPasswordDto,
  ) {
    return this.vendorService.changePassword(vendorId, dto);
  }

  // ---------------- PUBLIC / ADMIN DIRECTORY & MANAGEMENT ---------------- //

  @Public()
  @Get('getAll')
  @ApiOperation({
    summary:
      'Get all vendors with pagination & filtering (supports ?business_type=...&city=...&page=1&limit=10, or returns all if page & limit are omitted)',
  })
  @ApiResponse({ status: 200, description: 'Vendors retrieved successfully' })
  getVendors(@Query() query: VendorQueryDto, @Req() req: any) {
    return this.vendorService.getVendors(query, req?.headers?.authorization);
  }

  // ---------------- HALL VENDORS DIRECTORY API ---------------- //

  @Public()
  @Get([
    'halls',
    'hall',
    'all-halls',
    'getAllHalls',
    'business_type/hall',
    'businessType/hall',
  ])
  @ApiOperation({
    summary: 'Get all hall vendors (business_type = "hall")',
    description:
      'Returns all vendors whose business_type is "hall". Supports optional search and filters (?city=...&state=...&page=1&limit=10). If page & limit are omitted, returns all hall vendors.',
  })
  @ApiResponse({
    status: 200,
    description: 'Hall vendors retrieved successfully',
  })
  getHallVendors(@Query() query: VendorQueryDto, @Req() req: any) {
    return this.vendorService.getVendorsByBusinessType(
      VendorBusinessType.HALL,
      query,
      req?.headers?.authorization,
    );
  }

  @Public()
  @Get([
    'byBusinessType/:businessType',
    'by-type/:businessType',
    'businessType/:businessType',
    'type/:businessType',
  ])
  @ApiOperation({
    summary:
      'Get all vendors by business type (Returns all vendors of this type, or supports pagination ?page=1&limit=10)',
  })
  @ApiParam({
    name: 'businessType',
    enum: VendorBusinessType,
    example: VendorBusinessType.HALL,
    description:
      'Vendor business type: hall, decorator, tailor, catering, jewellery, photoandvideographer',
  })
  @ApiResponse({
    status: 200,
    description: 'Vendors of specified business type retrieved successfully',
  })
  getVendorsByBusinessType(
    @Param('businessType') businessType: string,
    @Query() query: VendorQueryDto,
    @Req() req: any,
  ) {
    return this.vendorService.getVendorsByBusinessType(
      businessType,
      query,
      req?.headers?.authorization,
    );
  }

  @Public()
  @Get('get/:vendorId')
  @ApiOperation({ summary: 'Get vendor details by vendorId' })
  @ApiResponse({ status: 200, description: 'Vendor retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Vendor not found' })
  getVendorById(@Param('vendorId') vendorId: string, @Req() req: any) {
    return this.vendorService.getVendorById(
      vendorId,
      req?.headers?.authorization,
    );
  }

  @UseGuards(VendorOrAdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @ApiBearerAuth('vendor-jwt')
  @Patch([
    'verify/:vendorId',
    'status/:vendorId',
    'updateStatus/:vendorId',
    'approve/:vendorId',
    'block/:vendorId',
  ])
  @ApiOperation({
    summary:
      'Update vendor approval / block / verification status (e.g. status: "approved" or "blocked")',
  })
  @ApiResponse({ status: 200, description: 'Vendor status updated successfully' })
  verifyVendor(
    @Param('vendorId') vendorId: string,
    @Body() dto: UpdateVendorStatusDto,
  ) {
    return this.vendorService.updateStatus(vendorId, dto);
  }

  @UseGuards(VendorOrAdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @ApiBearerAuth('vendor-jwt')
  @Delete('delete/:vendorId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete vendor by vendorId' })
  @ApiResponse({ status: 200, description: 'Vendor deleted successfully' })
  @ApiResponse({ status: 404, description: 'Vendor not found' })
  deleteVendor(@Param('vendorId') vendorId: string) {
    return this.vendorService.deleteVendor(vendorId);
  }

  // ---------------- USER VENDOR RATING & REVIEW ENDPOINTS ---------------- //

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Post(['rate', 'rating', 'give-rating', 'addRating'])
  @ApiOperation({
    summary:
      'Submit or update/overwrite rating & review for a vendor (User authenticated). Overwrites previous rating if user already rated this vendor.',
  })
  @ApiResponse({
    status: 200,
    description: 'Rating submitted or updated successfully',
  })
  @ApiResponse({ status: 400, description: 'Validation failed or missing vendorId' })
  @ApiResponse({ status: 401, description: 'Unauthorized user token' })
  @ApiResponse({ status: 404, description: 'Vendor or User not found' })
  rateVendor(
    @CurrentUser('userId') userId: string,
    @Body() dto: RateVendorDto,
  ) {
    return this.vendorService.rateVendor(userId, dto);
  }

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Post(['rate/:vendorId', 'rating/:vendorId', 'give-rating/:vendorId', 'addRating/:vendorId'])
  @ApiOperation({
    summary:
      'Submit or update/overwrite rating & review for a vendor by route parameter vendorId (User authenticated).',
  })
  @ApiParam({
    name: 'vendorId',
    example: 'VBVEN123456',
    description: 'Unique Vendor ID to rate',
  })
  @ApiResponse({
    status: 200,
    description: 'Rating submitted or updated successfully',
  })
  rateVendorByParam(
    @CurrentUser('userId') userId: string,
    @Param('vendorId') vendorId: string,
    @Body() dto: RateVendorDto,
  ) {
    return this.vendorService.rateVendor(userId, dto, vendorId);
  }

  @Public()
  @Get(['ratings/getAll', 'allRatings', 'all-ratings', 'reviews/getAll'])
  @ApiOperation({
    summary: 'Get all ratings & reviews across all vendors (Public endpoint)',
  })
  @ApiResponse({
    status: 200,
    description: 'All ratings and reviews retrieved successfully',
  })
  getAllRatings(@Query() query: VendorRatingQueryDto) {
    return this.vendorService.getAllRatings(query);
  }

  @Public()
  @Get(['ratings/:vendorId', 'reviews/:vendorId', 'rating/:vendorId'])
  @ApiOperation({
    summary:
      'Get all ratings, reviews, star distribution and average rating for a vendor (Public endpoint)',
  })
  @ApiParam({
    name: 'vendorId',
    example: 'VBVEN123456',
    description: 'Unique Vendor ID',
  })
  @ApiResponse({
    status: 200,
    description: 'Vendor ratings and reviews retrieved successfully',
  })
  @ApiResponse({ status: 404, description: 'Vendor not found' })
  getVendorRatings(
    @Param('vendorId') vendorId: string,
    @Query() query: VendorRatingQueryDto,
  ) {
    return this.vendorService.getVendorRatings(vendorId, query);
  }

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Get(['my-rating/:vendorId', 'myRating/:vendorId', 'user-rating/:vendorId'])
  @ApiOperation({
    summary: 'Get current logged-in user rating for a specific vendor',
  })
  @ApiParam({
    name: 'vendorId',
    example: 'VBVEN123456',
    description: 'Unique Vendor ID',
  })
  @ApiResponse({
    status: 200,
    description: 'User rating status retrieved successfully',
  })
  getMyRatingForVendor(
    @CurrentUser('userId') userId: string,
    @Param('vendorId') vendorId: string,
  ) {
    return this.vendorService.getUserRatingForVendor(userId, vendorId);
  }

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Delete(['rating/:vendorId', 'deleteRating/:vendorId', 'rate/:vendorId'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete current user rating for a vendor and update vendor stats',
  })
  @ApiParam({
    name: 'vendorId',
    example: 'VBVEN123456',
    description: 'Unique Vendor ID',
  })
  @ApiResponse({ status: 200, description: 'Rating deleted successfully' })
  @ApiResponse({ status: 404, description: 'Rating not found' })
  deleteUserRating(
    @CurrentUser('userId') userId: string,
    @Param('vendorId') vendorId: string,
  ) {
    return this.vendorService.deleteRating(userId, vendorId);
  }
}
