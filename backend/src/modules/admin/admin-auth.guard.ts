import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../../services/supabase/supabase.service';
import { requireSecret, verifyJwt } from '../../common/security/security.util';

interface AdminJwtPayload {
  sub?: string;
  email?: string;
  role?: string;
  exp: number;
}

@Injectable()
export class AdminAuthGuard implements CanActivate {
  private readonly logger = new Logger(AdminAuthGuard.name);
  private readonly jwtSecret: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly supabaseService: SupabaseService,
  ) {
    this.jwtSecret = requireSecret('ADMIN_JWT_SECRET', this.configService.get<string>('ADMIN_JWT_SECRET'));
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers['authorization'];

    if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Admin access required.');
    }

    // Only signed HS256 JWTs are accepted. The legacy `db_admin_tok_` and
    // `admin-session-` formats were removed because they embedded the signing secret.
    const payload = verifyJwt<AdminJwtPayload>(authHeader.slice(7).trim(), this.jwtSecret);
    if (!payload || !payload.email) {
      throw new UnauthorizedException('Invalid or expired admin session. Please log in again.');
    }

    let role = payload.role || '';
    let id = payload.sub;

    // Re-check the account on every request so deactivation and role changes apply immediately.
    if (this.supabaseService.isPgConnected()) {
      try {
        const res = await this.supabaseService.query<any>(
          `SELECT id, role, is_active FROM admins WHERE email = $1 LIMIT 1`,
          [String(payload.email).toLowerCase()],
        );
        const record = res.rows[0];
        if (record) {
          if (record.is_active === false) {
            throw new UnauthorizedException('This admin account has been deactivated.');
          }
          role = record.role || role;
          id = record.id || id;
        }
      } catch (err) {
        if (err instanceof UnauthorizedException) throw err;
        this.logger.warn(`Admin account re-check failed: ${err.message}`);
      }
    }

    if (!role) {
      throw new UnauthorizedException('Admin session has no role.');
    }

    request.admin = { id, email: payload.email, role };
    return true;
  }
}
