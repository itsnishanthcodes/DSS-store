import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from './decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const admin = request.admin;

    if (!admin) {
      throw new ForbiddenException('Admin user not authenticated.');
    }

    const currentRole = admin.role;
    if (!currentRole) {
      throw new ForbiddenException('Admin role missing.');
    }

    // Super Admin has universal access
    if (currentRole === 'super_admin' || currentRole === 'superadmin') {
      return true;
    }

    const hasRole = requiredRoles.includes(currentRole);
    if (!hasRole) {
      throw new ForbiddenException(
        `Access denied. Role "${currentRole}" lacks required privileges [${requiredRoles.join(', ')}].`,
      );
    }

    return true;
  }
}
