import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { CustomerService } from './customer.service';

@Injectable()
export class CustomerAuthGuard implements CanActivate {
  constructor(private readonly customerService: CustomerService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader) {
      throw new UnauthorizedException('Missing authorization header.');
    }

    const [bearer, token] = authHeader.split(' ');
    if (bearer !== 'Bearer' || !token) {
      throw new UnauthorizedException('Invalid authorization format. Expected Bearer <token>.');
    }

    const customer = await this.customerService.verifyToken(token);
    if (!customer) {
      throw new UnauthorizedException('Invalid or expired customer session.');
    }

    request.customer = customer;
    return true;
  }
}
