import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { CartService } from './cart.service';
import { CalculateCartDto } from './dto/calculate-cart.dto';
import { MergeCartSessionDto, SaveCartSessionDto } from './dto/cart-session.dto';
import { CustomerAuthGuard } from '../customer/customer-auth.guard';

@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Post('calculate')
  async calculate(@Body() dto: CalculateCartDto) {
    return this.cartService.calculateCart(dto);
  }

  @Post('validate')
  async validate(@Body() dto: CalculateCartDto) {
    return this.cartService.validateCart(dto);
  }

  @Post('session')
  async saveSession(@Body() dto: SaveCartSessionDto) {
    // The customer email is attached only through the authenticated merge endpoint,
    // so nobody can plant a cart on someone else's account.
    return this.cartService.saveCartSession(dto.sessionId, dto.items, undefined, dto.couponCode);
  }

  @Get('session/:sessionId')
  async getSession(@Param('sessionId') sessionId: string) {
    return this.cartService.getCartSession(sessionId);
  }

  @UseGuards(CustomerAuthGuard)
  @Post('session/merge')
  async mergeSession(@Body() dto: MergeCartSessionDto, @Req() req: any) {
    return this.cartService.mergeCartSessions(dto.guestSessionId, req.customer.email);
  }
}
