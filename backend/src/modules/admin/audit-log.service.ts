import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../../services/supabase/supabase.service';

export interface AuditLogEntry {
  id?: string;
  actorId?: string;
  actorEmail: string;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, any>;
  ipAddress?: string;
  createdAt?: string;
}

@Injectable()
export class AuditLogService {
  private readonly logger = new Logger(AuditLogService.name);
  private inMemoryLogs: AuditLogEntry[] = [];

  constructor(private readonly supabaseService: SupabaseService) {}

  /**
   * Record an immutable audit log entry in PostgreSQL
   */
  async logAction(entry: {
    actorId?: string;
    actorEmail: string;
    actorRole?: string;
    action: string;
    entityType: string;
    entityId?: string;
    details?: any;
    ipAddress?: string;
  }): Promise<void> {
    const record: AuditLogEntry = {
      ...entry,
      actorRole: entry.actorRole || 'super_admin',
      details: entry.details || {},
      createdAt: new Date().toISOString(),
    };

    // Keep recent in memory for quick retrieval
    this.inMemoryLogs.unshift(record);
    if (this.inMemoryLogs.length > 500) {
      this.inMemoryLogs.pop();
    }

    if (this.supabaseService.isPgConnected()) {
      try {
        await this.supabaseService.query(
          `INSERT INTO audit_logs (
            actor_id, actor_email, actor_role, action,
            entity_type, entity_id, details, ip_address, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())`,
          [
            record.actorId || null,
            record.actorEmail,
            record.actorRole,
            record.action,
            record.entityType,
            record.entityId || null,
            JSON.stringify(record.details),
            record.ipAddress || null,
          ],
        );
      } catch (err) {
        this.logger.warn(`Failed to persist audit log to PostgreSQL: ${err.message}`);
      }
    }
  }

  /**
   * Retrieve audit logs with filtering and pagination
   */
  async getLogs(filter: {
    limit?: number;
    offset?: number;
    actorEmail?: string;
    entityType?: string;
    action?: string;
  } = {}): Promise<{ logs: any[]; total: number }> {
    const limit = Math.min(filter.limit || 50, 200);
    const offset = filter.offset || 0;

    if (this.supabaseService.isPgConnected()) {
      try {
        const conditions: string[] = [];
        const params: any[] = [];
        let pIdx = 1;

        if (filter.actorEmail) {
          conditions.push(`actor_email ILIKE $${pIdx++}`);
          params.push(`%${filter.actorEmail}%`);
        }
        if (filter.entityType) {
          conditions.push(`entity_type = $${pIdx++}`);
          params.push(filter.entityType);
        }
        if (filter.action) {
          conditions.push(`action ILIKE $${pIdx++}`);
          params.push(`%${filter.action}%`);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

        const countRes = await this.supabaseService.query<any>(
          `SELECT COUNT(*) as total FROM audit_logs ${whereClause}`,
          params,
        );
        const total = Number(countRes.rows[0]?.total || 0);

        const dataRes = await this.supabaseService.query<any>(
          `SELECT * FROM audit_logs ${whereClause} ORDER BY created_at DESC LIMIT $${pIdx++} OFFSET $${pIdx++}`,
          [...params, limit, offset],
        );

        return {
          logs: dataRes.rows.map((r) => ({
            id: r.id,
            actorId: r.actor_id,
            actorEmail: r.actor_email,
            actorRole: r.actor_role,
            action: r.action,
            entityType: r.entity_type,
            entityId: r.entity_id,
            details: typeof r.details === 'string' ? JSON.parse(r.details) : r.details,
            ipAddress: r.ip_address,
            createdAt: r.created_at,
          })),
          total,
        };
      } catch (err) {
        this.logger.warn(`Failed to query audit logs from PostgreSQL: ${err.message}`);
      }
    }

    // Fallback to in-memory
    let logs = [...this.inMemoryLogs];
    if (filter.actorEmail) {
      const emailQuery = filter.actorEmail.toLowerCase();
      logs = logs.filter((l) => l.actorEmail.toLowerCase().includes(emailQuery));
    }
    if (filter.entityType) {
      logs = logs.filter((l) => l.entityType === filter.entityType);
    }
    if (filter.action) {
      const actionQuery = filter.action.toLowerCase();
      logs = logs.filter((l) => l.action.toLowerCase().includes(actionQuery));
    }

    return {
      logs: logs.slice(offset, offset + limit),
      total: logs.length,
    };
  }
}
