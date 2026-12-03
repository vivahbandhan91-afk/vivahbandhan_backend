import {
  Controller,
  Post,
  Get,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
  HttpCode,
  HttpStatus,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { UserSubscriptionPlanService } from './user-subscription-plan.service';
import { CreateUserSubscriptionPlanDto } from './dto/create-user-subscription-plan.dto';
import { UpdateUserSubscriptionPlanDto } from './dto/update-user-subscription-plan.dto';
import { PurchaseUserSubscriptionDto } from './dto/purchase-user-subscription.dto';
import { VerifyPaymentDto } from './dto/verify-payment.dto';
import { AdminJwtAuthGuard } from '../../common/guards/admin-jwt-auth.guard';
import { UserJwtAuthGuard } from '../../common/guards/user-jwt-auth.guard';
import { UserOrAdminJwtAuthGuard } from '../../common/guards/user-or-admin-jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';

@ApiTags('User Subscription & Cashfree Payment API')
@Controller([
  'user/subscription/plan',
  'user/subscription',
  'user-subscription',
  'user-subscription-plan',
])
export class UserSubscriptionPlanController {
  constructor(
    private readonly planService: UserSubscriptionPlanService,
  ) {}

  // =========================================================================
  // 1. PUBLIC / USER PLAN BROWSING
  // =========================================================================

  @Public()
  @Get(['plans', 'getAll', 'plan/getAll', 'active-plans'])
  @ApiOperation({
    summary: 'Get all available user subscription plans (Public / User accessible)',
  })
  @ApiResponse({ status: 200, description: 'List of all subscription plans' })
  async getAllPlans() {
    const plans = await this.planService.findAll(true);
    return {
      message: 'Subscription plans retrieved successfully',
      data: plans,
    };
  }

  @Public()
  @Get(['plan/get/:id', 'plans/:id', 'get/:id'])
  @ApiOperation({ summary: 'Get single subscription plan details by ID' })
  @ApiParam({ name: 'id', example: 1, description: 'Plan ID' })
  @ApiResponse({ status: 200, description: 'Subscription plan details' })
  @ApiResponse({ status: 404, description: 'Subscription plan not found' })
  async getPlanById(@Param('id', ParseIntPipe) id: number) {
    const plan = await this.planService.findById(id);
    return {
      data: plan,
    };
  }

  // =========================================================================
  // 2. USER SUBSCRIPTION PURCHASE & CASHFREE PAYMENT FLOW
  // =========================================================================

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Post(['purchase', 'buy', 'checkout', 'create-order'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Initiate subscription purchase with Cashfree Payment Gateway (User Authenticated)',
    description:
      'Creates a Cashfree PG order and returns payment_session_id and order_id for Cashfree checkout SDK',
  })
  @ApiResponse({
    status: 200,
    description: 'Cashfree order created with payment session ID',
  })
  @ApiResponse({ status: 401, description: 'User authentication required' })
  @ApiResponse({ status: 404, description: 'Plan or User not found' })
  async purchasePlan(
    @CurrentUser('userId') userId: string,
    @Body() dto: PurchaseUserSubscriptionDto,
  ) {
    return await this.planService.purchase(userId, dto);
  }

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Post(['verify-payment', 'verifyPayment', 'confirm-payment', 'payment-success'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Verify Cashfree Payment & Activate User Subscription',
    description:
      'Queries Cashfree API with orderId. If PAID, activates subscription and initializes feature quotas (contacts, chat, etc.)',
  })
  @ApiResponse({
    status: 200,
    description: 'Payment verified and subscription activated',
  })
  @ApiResponse({ status: 400, description: 'Payment not completed or invalid order' })
  async verifyPayment(
    @CurrentUser('userId') userId: string,
    @Body() dto: VerifyPaymentDto,
  ) {
    return await this.planService.verifyPayment(userId, dto);
  }

  @Public()
  @Post(['cashfree-webhook', 'webhook'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cashfree Payment Gateway Asynchronous Webhook Endpoint',
  })
  async handleWebhook(@Body() payload: any) {
    return await this.planService.handleWebhook(payload);
  }

  // =========================================================================
  // 3. USER FEATURE ENTITLEMENTS & QUOTA APIS
  // =========================================================================

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Get(['my-subscription', 'active', 'current', 'my-plan'])
  @ApiOperation({
    summary:
      'Get currently active subscription, expiry date, and live remaining quotas (Contacts, Chat, etc.)',
  })
  @ApiResponse({
    status: 200,
    description: 'Active subscription status and remaining quotas',
  })
  async getMySubscription(@CurrentUser('userId') userId: string) {
    return await this.planService.getActiveSubscription(userId);
  }

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Post(['unlock-contact/:targetUserId', 'view-contact/:targetUserId'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Unlock & view contact phone/email of another matrimonial profile (deducts 1 from contact quota if not previously viewed)',
  })
  @ApiParam({
    name: 'targetUserId',
    example: 'VB654321',
    description: 'Matrimonial UserId whose contact details to unlock',
  })
  @ApiResponse({
    status: 200,
    description: 'Contact details unlocked successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'No active plan or contact quota exhausted',
  })
  async unlockContact(
    @CurrentUser('userId') viewerUserId: string,
    @Param('targetUserId') targetUserId: string,
  ) {
    return await this.planService.unlockContact(viewerUserId, targetUserId);
  }

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Get('can-chat')
  @ApiOperation({
    summary: 'Check if logged-in user has permission to initiate direct chat',
  })
  async canChat(@CurrentUser('userId') userId: string) {
    return await this.planService.canChat(userId);
  }

  @UseGuards(UserJwtAuthGuard)
  @ApiBearerAuth('user-jwt')
  @Get(['history', 'my-orders', 'invoices'])
  @ApiOperation({ summary: 'Get user subscription purchase history & invoices' })
  async getHistory(@CurrentUser('userId') userId: string) {
    return await this.planService.getSubscriptionHistory(userId);
  }

  // =========================================================================
  // 4. ADMIN PLAN MANAGEMENT (CRUD)
  // =========================================================================

  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @Post(['plan/add', 'add'])
  @ApiOperation({
    summary: 'Create a new user subscription plan with feature limits (Admin Only)',
  })
  @ApiResponse({
    status: 201,
    description: 'Subscription plan created successfully',
  })
  @ApiResponse({ status: 401, description: 'Admin authentication required' })
  @ApiResponse({ status: 409, description: 'Subscription plan already exists' })
  async createPlan(@Body() dto: CreateUserSubscriptionPlanDto) {
    const plan = await this.planService.create(dto);
    return {
      message: 'Subscription plan created successfully',
      data: plan,
    };
  }

  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @Put(['plan/update/:id', 'update/:id'])
  @ApiOperation({
    summary: 'Update user subscription plan by ID (Admin Only - PUT)',
  })
  @ApiResponse({
    status: 200,
    description: 'Subscription plan updated successfully',
  })
  async updatePlan(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserSubscriptionPlanDto,
  ) {
    const plan = await this.planService.update(id, dto);
    return {
      message: 'Subscription plan updated successfully',
      data: plan,
    };
  }

  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @Patch(['plan/update/:id', 'update/:id'])
  @ApiOperation({
    summary: 'Update user subscription plan by ID (Admin Only - PATCH alias)',
  })
  async patchPlan(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserSubscriptionPlanDto,
  ) {
    const plan = await this.planService.update(id, dto);
    return {
      message: 'Subscription plan updated successfully',
      data: plan,
    };
  }

  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @Delete(['plan/delete/:id', 'delete/:id'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete user subscription plan by ID (Admin Only)' })
  @ApiResponse({
    status: 200,
    description: 'Subscription plan deleted successfully',
  })
  async deletePlan(@Param('id', ParseIntPipe) id: number) {
    await this.planService.remove(id);
    return {
      message: 'Subscription plan deleted successfully',
    };
  }
}
