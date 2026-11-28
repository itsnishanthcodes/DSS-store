import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

describe('RolesGuard (Unit)', () => {
  let guard: RolesGuard;
  let reflector: Reflector;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new RolesGuard(reflector);
  });

  const createMockContext = (adminUser: any): ExecutionContext => {
    return {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: jest.fn().mockReturnValue({
        getRequest: jest.fn().mockReturnValue({
          admin: adminUser,
        }),
      }),
    } as unknown as ExecutionContext;
  };

  it('should allow access if no roles are required on the endpoint', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    const context = createMockContext({ role: 'support_agent' });

    expect(guard.canActivate(context)).toBe(true);
  });

  it('should grant access to super_admin unconditionally', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['marketing_manager']);
    const context = createMockContext({ role: 'super_admin' });

    expect(guard.canActivate(context)).toBe(true);
  });

  it('should allow access when admin role matches required roles', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['catalog_manager', 'operations_manager']);
    const context = createMockContext({ role: 'catalog_manager' });

    expect(guard.canActivate(context)).toBe(true);
  });

  it('should deny access and throw ForbiddenException when admin role does not match', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['super_admin', 'marketing_manager']);
    const context = createMockContext({ role: 'support_agent' });

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('should throw ForbiddenException if request has no authenticated admin', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['operations_manager']);
    const context = createMockContext(null);

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });
});
