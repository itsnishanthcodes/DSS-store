import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Pool, QueryResult, QueryResultRow } from 'pg';

@Injectable()
export class SupabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SupabaseService.name);
  private storageClient: SupabaseClient | null = null;
  private pgPool: Pool | null = null;
  private isStorageConfigured = false;
  private isPgConfigured = false;

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit() {
    await this.initPostgresConnection();
    await this.initStorageClient();
  }

  async onModuleDestroy() {
    if (this.pgPool) {
      await this.pgPool.end();
      this.logger.log('PostgreSQL connection pool closed.');
    }
  }

  /**
   * 1. Initialize PostgreSQL Database Connection using the Supabase Connection String
   */
  private async initPostgresConnection() {
    let rawConnString =
      this.configService.get<string>('DATABASE_URL') ||
      this.configService.get<string>('SUPABASE_DB_URL');

    const supabaseUrl = this.configService.get<string>('SUPABASE_URL');
    if (!rawConnString && supabaseUrl && (supabaseUrl.startsWith('postgres://') || supabaseUrl.startsWith('postgresql://'))) {
      rawConnString = supabaseUrl;
    }

    if (!rawConnString || rawConnString.includes('sample-project')) {
      this.logger.warn('PostgreSQL connection string not provided. Operating with in-memory persistence fallback.');
      return;
    }

    try {
      // Parse connection string with support for raw special characters in passwords (e.g., ?, @, /, $)
      const poolConfig = this.parsePostgresUrl(rawConnString);

      this.pgPool = new Pool({
        ...poolConfig,
        ssl: { rejectUnauthorized: false },
        max: 10,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
      });

      // Handle idle client errors gracefully to prevent network drops / pooler timeouts from crashing the process
      this.pgPool.on('error', (err) => {
        this.logger.warn(`PostgreSQL connection pool idle client notice: ${err.message}`);
      });

      // Test connection
      const test = await this.pgPool.query('SELECT NOW() as now, current_database() as db');
      this.isPgConfigured = true;
      this.logger.log(`✅ Supabase PostgreSQL connected successfully: DB "${test.rows[0].db}" at ${test.rows[0].now}`);
    } catch (err) {
      this.logger.error(`❌ PostgreSQL connection failed: ${err.message}. Running fallback mode.`);
      this.isPgConfigured = false;
    }
  }

  /**
   * 2. Initialize Supabase Storage Client using Service Role Key
   */
  private async initStorageClient() {
    let projectUrl =
      this.configService.get<string>('SUPABASE_PROJECT_URL') ||
      this.configService.get<string>('SUPABASE_URL');

    // If SUPABASE_URL was a postgres connection string, extract project ref from user: postgres.<ref>
    if (projectUrl && (projectUrl.startsWith('postgres://') || projectUrl.startsWith('postgresql://'))) {
      const match = projectUrl.match(/postgres\.([a-zA-Z0-9_-]+):/);
      if (match && match[1]) {
        projectUrl = `https://${match[1]}.supabase.co`;
      }
    }

    const serviceRoleKey =
      this.configService.get<string>('SUPABASE_SERVICE_ROLE_KEY') ||
      this.configService.get<string>('SUPABASE_ANON_KEY');

    if (projectUrl && serviceRoleKey && !serviceRoleKey.includes('sample_service_role')) {
      try {
        this.storageClient = createClient(projectUrl, serviceRoleKey, {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
          },
        });
        this.isStorageConfigured = true;
        this.logger.log(`✅ Supabase Storage initialized with Service Role Key for URL: ${projectUrl}`);
      } catch (err) {
        this.logger.warn(`Failed to initialize Supabase Storage: ${err.message}`);
      }
    } else {
      this.logger.warn(
        'Supabase Service Role Key not set or using placeholder. Storage operates with CDN mock fallback.',
      );
    }
  }

  /**
   * Helper to robustly parse PostgreSQL URL even when passwords contain unescaped characters like ?, @, /, $
   */
  private parsePostgresUrl(connStr: string) {
    const regex = /^(?:postgres|postgresql):\/\/([^:]+):(.*)@([^:/]+)(?::(\d+))?\/([^?]+)(?:\?.*)?$/;
    const match = connStr.match(regex);

    if (match) {
      const [, user, password, host, port, database] = match;
      return {
        user,
        password,
        host,
        port: port ? parseInt(port, 10) : 5432,
        database,
      };
    }

    // Fallback standard URL parse
    const parsed = new URL(connStr);
    return {
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      host: parsed.hostname,
      port: parsed.port ? parseInt(parsed.port, 10) : 5432,
      database: parsed.pathname.replace(/^\//, ''),
    };
  }

  /**
   * Direct PostgreSQL query execution on Supabase
   */
  async query<T extends QueryResultRow = any>(sql: string, params: any[] = []): Promise<QueryResult<T>> {
    if (!this.pgPool) {
      throw new Error('PostgreSQL database pool is not connected.');
    }
    return this.pgPool.query<T>(sql, params);
  }

  getPgPool(): Pool | null {
    return this.pgPool;
  }

  isPgConnected(): boolean {
    return this.isPgConfigured && this.pgPool !== null;
  }

  hasClient(): boolean {
    return this.isPgConnected() || this.isStorageConfigured;
  }

  /**
   * Supabase Storage: Admin upload using Service Role Key (bypassing RLS)
   */
  async uploadImage(
    bucket: string,
    filePath: string,
    fileBuffer: Buffer,
    contentType = 'image/jpeg',
  ): Promise<{ path: string; publicUrl: string }> {
    if (!this.isStorageConfigured || !this.storageClient) {
      this.logger.warn(`Storage Service Role client not configured. Simulating image upload for ${filePath}.`);
      return {
        path: filePath,
        publicUrl: `https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800`,
      };
    }

    try {
      // 1. Ensure bucket exists using service role privileges
      await this.storageClient.storage.createBucket(bucket, {
        public: true,
      }).catch(() => {}); // Ignore error if bucket already exists

      // 2. Upload file
      const { data, error } = await this.storageClient.storage
        .from(bucket)
        .upload(filePath, fileBuffer, {
          contentType,
          upsert: true,
        });

      if (error) {
        this.logger.error(`Supabase Storage upload error: ${error.message}`);
        throw error;
      }

      // 3. Get public URL
      const {
        data: { publicUrl },
      } = this.storageClient.storage.from(bucket).getPublicUrl(data.path);

      this.logger.log(`Uploaded asset to bucket "${bucket}" via Service Role: ${publicUrl}`);
      return { path: data.path, publicUrl };
    } catch (err) {
      this.logger.error(`Upload to Supabase Storage bucket failed: ${err.message}`);
      throw err;
    }
  }

  getStorageClient(): SupabaseClient | null {
    return this.storageClient;
  }

  getClient(): SupabaseClient | null {
    return this.storageClient;
  }
}
