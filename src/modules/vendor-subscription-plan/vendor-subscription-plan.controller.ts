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
  ApiQuery,
} from '@nestjs/swagger';
import { VendorSubscriptionPlanService } from './vendor-subscription-plan.service';
import { CreateVendorSubscriptionPlanDto } from './dto/create-vendor-subscription-plan.dto';
import { UpdateVendorSubscriptionPlanDto } from './dto/update-vendor-subscription-plan.dto';
import { PurchaseVendorSubscriptionDto } from './dto/purchase-vendor-subscription.dto';
import { VerifyVendorPaymentDto } from './dto/verify-vendor-payment.dto';
import { AdminJwtAuthGuard } from '../../common/guards/admin-jwt-auth.guard';
import { VendorJwtAuthGuard } from '../../common/guards/vendor-jwt-auth.guard';
import { CurrentVendor } from '../../common/decorators/current-vendor.decorator';
import { Public } from '../../common/decorators/public.decorator';

@ApiTags('Vendor Subscription & Cashfree Payment API')
@Controller([
  'vendor/subscription/plan',
  'vendor/subscription',
  'vendor-subscription-plan',
])
export class VendorSubscriptionPlanController {
  constructor(
    private readonly planService: VendorSubscriptionPlanService,
  ) {}

  // =========================================================================
  // 1. PUBLIC / VENDOR PLAN BROWSING
  // =========================================================================

  @Public()
  @Get(['plans', 'getAll', 'plan/getAll', 'active-plans', ''])
  @ApiOperation({
    summary: 'Get all available vendor subscription plans (Basic ₹0 & Prime ₹499)',
  })
  @ApiResponse({ status: 200, description: 'Return all vendor subscription plans' })
  async getAllPlans() {
    const plans = await this.planService.findAll();
    return {
      message: 'Vendor subscription plans retrieved successfully',
      data: plans,
    };
  }

  @Public()
  @Get(['get/:id', 'plan/get/:id', 'plans/:id'])
  @ApiOperation({ summary: 'Get vendor subscription plan by ID' })
  @ApiParam({ name: 'id', example: 1, description: 'Plan ID' })
  @ApiResponse({ status: 200, description: 'Return subscription plan details' })
  @ApiResponse({ status: 404, description: 'Subscription plan not found' })
  async getPlanById(@Param('id', ParseIntPipe) id: number) {
    const plan = await this.planService.findById(id);
    return {
      data: plan,
    };
  }

  // =========================================================================
  // 2. VENDOR ACTIVE SUBSCRIPTION & FREE BASIC PLAN STATUS
  // =========================================================================

  @UseGuards(VendorJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @Get(['my-subscription', 'active', 'current', 'my-plan', 'status'])
  @ApiOperation({
    summary:
      'Get vendor active subscription status & entitlements (Defaults to ₹0 Free Plan if not subscribed)',
    description:
      'If subscribed to Prime Plan, returns active Prime status, verified tag, and expiry. If unsubscribed/expired, returns Free Basic Plan (₹0) information.',
  })
  @ApiResponse({
    status: 200,
    description: 'Vendor active subscription or Free Basic Plan details',
  })
  @ApiResponse({ status: 401, description: 'Vendor authentication required' })
  async getMySubscription(@CurrentVendor('vendorId') vendorId: string) {
    return await this.planService.getActiveSubscription(vendorId);
  }

  // =========================================================================
  // 3. VENDOR SUBSCRIPTION PURCHASE & CASHFREE GATEWAY
  // =========================================================================

  @UseGuards(VendorJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @Post(['purchase', 'buy', 'checkout', 'create-order'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Purchase / Upgrade Vendor Subscription (Cashfree Payment Gateway / Instant Free Plan)',
    description:
      'If Plan is Free (₹0), activates instantly. If Plan is Paid (₹499 Prime), creates Cashfree order and returns payment_session_id.',
  })
  @ApiResponse({
    status: 200,
    description: 'Order created with paymentSessionId or Free Plan activated',
  })
  @ApiResponse({ status: 401, description: 'Vendor authentication required' })
  @ApiResponse({ status: 404, description: 'Plan or Vendor not found' })
  async purchasePlan(
    @CurrentVendor('vendorId') vendorId: string,
    @Body() dto: PurchaseVendorSubscriptionDto,
  ) {
    return await this.planService.purchase(vendorId, dto);
  }

  // =========================================================================
  // 4. VERIFY CASHFREE PAYMENT & ACTIVATE PRIME SUBSCRIPTION
  // =========================================================================

  @UseGuards(VendorJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @Post(['verify-payment', 'verifyPayment', 'confirm-payment', 'payment-success'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Verify Cashfree Payment & Activate Prime Vendor Subscription',
    description:
      'Verifies order status with Cashfree. If PAID, activates Prime entitlements (Verified Tag, Direct Enquiries, Elevated Visibility, Ads/Offers).',
  })
  @ApiResponse({
    status: 200,
    description: 'Payment verified and Prime Subscription activated',
  })
  @ApiResponse({ status: 400, description: 'Payment not completed or invalid order' })
  async verifyPayment(
    @CurrentVendor('vendorId') vendorId: string,
    @Body() dto: VerifyVendorPaymentDto,
  ) {
    return await this.planService.verifyPayment(vendorId, dto);
  }

  // =========================================================================
  // 5. CASHFREE WEBHOOK
  // =========================================================================

  @Public()
  @Post(['cashfree-webhook', 'webhook'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cashfree Vendor Payment Asynchronous Webhook Endpoint',
  })
  async handleWebhook(@Body() payload: any) {
    return await this.planService.handleWebhook(payload);
  }

  // =========================================================================
  // 6. VENDOR SUBSCRIPTION & PAYMENT HISTORY
  // =========================================================================

  @UseGuards(VendorJwtAuthGuard)
  @ApiBearerAuth('vendor-jwt')
  @Get(['history', 'my-orders', 'invoices'])
  @ApiOperation({ summary: 'Get vendor subscription purchase history & invoices' })
  async getHistory(@CurrentVendor('vendorId') vendorId: string) {
    const history = await this.planService.getSubscriptionHistory(vendorId);
    return {
      message: 'Vendor subscription history retrieved successfully',
      data: history,
    };
  }

  // =========================================================================
  // 7. ADMIN SUBSCRIPTION & PLAN MANAGEMENT (CRUD)
  // =========================================================================

  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @Get(['admin/all-subscriptions', 'admin/subscriptions'])
  @ApiOperation({
    summary: 'Admin: View all vendor subscriptions across all vendors with pagination',
  })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiQuery({ name: 'status', required: false, example: 'ACTIVE' })
  async getAdminAllSubscriptions(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('status') status?: string,
  ) {
    return await this.planService.getAdminAllSubscriptions(
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
      status,
    );
  }

  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @Post(['plan/add', 'add', 'create'])
  @ApiOperation({ summary: 'Create a new vendor subscription plan (Admin Only)' })
  @ApiResponse({ status: 201, description: 'Subscription plan created successfully' })
  @ApiResponse({ status: 401, description: 'Admin authentication required' })
  @ApiResponse({ status: 409, description: 'Subscription plan already exists' })
  async createPlan(@Body() dto: CreateVendorSubscriptionPlanDto) {
    const plan = await this.planService.create(dto);
    return {
      message: 'Subscription plan created successfully',
      data: plan,
    };
  }

  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth('admin-jwt')
  @Put(['plan/update/:id', 'update/:id'])
  @ApiOperation({ summary: 'Update vendor subscription plan by ID (Admin Only - PUT)' })
  @ApiResponse({ status: 200, description: 'Subscription plan updated successfully' })
  @ApiResponse({ status: 401, description: 'Admin authentication required' })
  @ApiResponse({ status: 404, description: 'Subscription plan not found' })
  async updatePlan(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateVendorSubscriptionPlanDto,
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
  @ApiOperation({ summary: 'Update vendor subscription plan by ID (Admin Only - PATCH alias)' })
  async patchPlan(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateVendorSubscriptionPlanDto,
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
  @ApiOperation({ summary: 'Delete vendor subscription plan by ID (Admin Only)' })
  @ApiResponse({ status: 200, description: 'Subscription plan deleted successfully' })
  @ApiResponse({ status: 401, description: 'Admin authentication required' })
  @ApiResponse({ status: 404, description: 'Subscription plan not found' })
  async deletePlan(@Param('id', ParseIntPipe) id: number) {
    await this.planService.remove(id);
    return {
      message: 'Subscription plan deleted successfully',
    };
  }
}

