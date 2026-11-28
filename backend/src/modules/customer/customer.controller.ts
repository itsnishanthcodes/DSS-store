import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { CustomerService } from './customer.service';
import {
  CreateAddressDto,
  CreateReturnRequestDto,
  CreateReviewDto,
  LoginCustomerDto,
  RegisterCustomerDto,
  ToggleWishlistDto,
  UpdateAddressDto,
  UpdateProfileDto,
} from './dto/customer.dto';
import { CustomerAuthGuard } from './customer-auth.guard';

@Controller('customer')
export class CustomerController {
  constructor(private readonly customerService: CustomerService) {}

  /* ---------------- AUTHENTICATION ---------------- */

  @Post('auth/register')
  async register(@Body() dto: RegisterCustomerDto) {
    return this.customerService.register(dto);
  }

  @Post('auth/login')
  async login(@Body() dto: LoginCustomerDto) {
    return this.customerService.login(dto);
  }

  /* ---------------- PROFILE ---------------- */

  @UseGuards(CustomerAuthGuard)
  @Get('profile')
  async getProfile(@Req() req: any) {
    return this.customerService.getProfile(req.customer.id);
  }

  @UseGuards(CustomerAuthGuard)
  @Put('profile')
  async updateProfile(@Req() req: any, @Body() dto: UpdateProfileDto) {
    return this.customerService.updateProfile(req.customer.id, dto);
  }

  /* ---------------- ADDRESS BOOK ---------------- */

  @UseGuards(CustomerAuthGuard)
  @Get('addresses')
  async getAddresses(@Req() req: any) {
    return this.customerService.getAddresses(req.customer.id);
  }

  @UseGuards(CustomerAuthGuard)
  @Post('addresses')
  async addAddress(@Req() req: any, @Body() dto: CreateAddressDto) {
    return this.customerService.addAddress(req.customer.id, dto);
  }

  @UseGuards(CustomerAuthGuard)
  @Put('addresses/:id')
  async updateAddress(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: UpdateAddressDto,
  ) {
    return this.customerService.updateAddress(req.customer.id, id, dto);
  }

  @UseGuards(CustomerAuthGuard)
  @Delete('addresses/:id')
  async deleteAddress(@Req() req: any, @Param('id') id: string) {
    return this.customerService.deleteAddress(req.customer.id, id);
  }

  /* ---------------- ORDERS & RETURNS ---------------- */

  @UseGuards(CustomerAuthGuard)
  @Get('orders')
  async getOrders(@Req() req: any) {
    return this.customerService.getCustomerOrders(
      req.customer.id,
      req.customer.isVerified ? req.customer.email : null,
    );
  }

  @UseGuards(CustomerAuthGuard)
  @Post('returns')
  async createReturnRequest(@Req() req: any, @Body() dto: CreateReturnRequestDto) {
    return this.customerService.createReturnRequest(
      req.customer.id,
      req.customer.email,
      req.customer.phone,
      dto,
      Boolean(req.customer.isVerified),
    );
  }

  @UseGuards(CustomerAuthGuard)
  @Get('returns')
  async getReturns(@Req() req: any) {
    return this.customerService.getCustomerReturns(req.customer.id);
  }

  /* ---------------- WISHLIST ---------------- */

  @UseGuards(CustomerAuthGuard)
  @Get('wishlist')
  async getWishlist(@Req() req: any) {
    return this.customerService.getWishlist(req.customer.id);
  }

  @UseGuards(CustomerAuthGuard)
  @Post('wishlist/toggle')
  async toggleWishlist(@Req() req: any, @Body() dto: ToggleWishlistDto) {
    return this.customerService.toggleWishlist(req.customer.id, dto.productId);
  }

  /* ---------------- REVIEWS ---------------- */

  @Post('reviews')
  async createReview(@Req() req: any, @Body() dto: CreateReviewDto) {
    const customerId = req.customer?.id || null;
    const customerName = dto.customerName?.trim() || req.customer?.fullName || 'Verified Shopper';
    return this.customerService.createReview(
      customerId,
      customerName,
      dto,
    );
  }

  @Get('reviews/featured')
  async getFeaturedReviews() {
    return this.customerService.getFeaturedReviews();
  }

  @Get('reviews/product/:productId')
  async getProductReviews(@Param('productId') productId: string) {
    return this.customerService.getProductReviews(productId);
  }
}
