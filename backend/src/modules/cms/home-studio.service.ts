import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { promises as fs } from 'fs';
import * as path from 'path';
import { SupabaseService } from '../../services/supabase/supabase.service';

export interface HomeStudioRecord {
  config: Record<string, any> | null;
  updatedAt: string | null;
  storage: 'database' | 'file' | 'none';
}

const SECTION_KEY = 'home_studio';
const MAX_BYTES = 250_000;
const SAFE_KEY = /^[A-Za-z0-9_-]{1,40}$/;
const SAFE_URL = /^(https?:\/\/[^\s"'<>\\]+|\/[^\s"'<>\\]*)$/i;
const BLOCKED_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

/**
 * Home Studio settings: what the admin chose to show on the storefront home page
 * (section order, hidden sections, headings, occasion and weave cards, product sources).
 *
 * Stored as one row in homepage_sections (section_key 'home_studio', kept inactive so the
 * regular homepage payload ignores it). Without a database, it is kept in
 * storage/home-studio.json so the admin can still try it locally.
 */
@Injectable()
export class HomeStudioService {
  private readonly logger = new Logger(HomeStudioService.name);
  private readonly filePath = path.resolve(process.cwd(), 'storage', 'home-studio.json');

  constructor(private readonly supabaseService: SupabaseService) {}

  async get(): Promise<HomeStudioRecord> {
    if (this.supabaseService.isPgConnected()) {
      try {
        const res = await this.supabaseService.query<{ display_config: any; updated_at: string }>(
          `SELECT display_config, updated_at FROM homepage_sections WHERE section_key = $1 LIMIT 1`,
          [SECTION_KEY],
        );
        const row = res.rows[0];
        return {
          config: row?.display_config && Object.keys(row.display_config).length ? row.display_config : null,
          updatedAt: row?.updated_at ? new Date(row.updated_at).toISOString() : null,
          storage: 'database',
        };
      } catch (err) {
        this.logger.warn(`Reading Home Studio from the database failed, using the local file: ${err.message}`);
      }
    }
    return this.readFile();
  }

  async save(raw: unknown): Promise<HomeStudioRecord> {
    const config = HomeStudioService.sanitize(raw);
    if (!config || typeof config !== 'object' || Array.isArray(config)) {
      throw new BadRequestException('Home Studio settings must be an object.');
    }
    const json = JSON.stringify(config);
    if (Buffer.byteLength(json, 'utf8') > MAX_BYTES) {
      throw new BadRequestException('Home Studio settings are too large.');
    }

    if (this.supabaseService.isPgConnected()) {
      try {
        await this.supabaseService.query(
          `INSERT INTO homepage_sections (section_key, title, section_type, sort_order, is_active, display_config)
           VALUES ($1, 'Home Studio', 'home_studio', 0, false, $2::jsonb)
           ON CONFLICT (section_key)
           DO UPDATE SET display_config = EXCLUDED.display_config, updated_at = NOW()`,
          [SECTION_KEY, json],
        );
        return this.get();
      } catch (err) {
        this.logger.error(`Saving Home Studio to the database failed, using the local file: ${err.message}`);
      }
    }

    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify({ config, updatedAt: new Date().toISOString() }, null, 2), 'utf8');
    await fs.rename(tmp, this.filePath);
    return this.readFile();
  }

  private async readFile(): Promise<HomeStudioRecord> {
    try {
      const text = await fs.readFile(this.filePath, 'utf8');
      const data = JSON.parse(text);
      return {
        config: data?.config && typeof data.config === 'object' ? data.config : null,
        updatedAt: typeof data?.updatedAt === 'string' ? data.updatedAt : null,
        storage: 'file',
      };
    } catch {
      return { config: null, updatedAt: null, storage: 'none' };
    }
  }

  /** Keep only plain data: safe keys, bounded strings and arrays, and image fields that are real URLs. */
  static sanitize(value: unknown, depth = 0, key = ''): any {
    if (depth > 8) return undefined;
    if (typeof value === 'string') {
      const text = value.slice(0, 2000);
      if (key === 'image') {
        const url = text.trim();
        return url === '' || SAFE_URL.test(url) ? url : '';
      }
      return text;
    }
    if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
    if (typeof value === 'boolean') return value;
    if (Array.isArray(value)) {
      return value
        .slice(0, 60)
        .map((item) => HomeStudioService.sanitize(item, depth + 1, key))
        .filter((item) => item !== undefined);
    }
    if (value && typeof value === 'object') {
      const out: Record<string, any> = {};
      for (const [k, v] of Object.entries(value as Record<string, unknown>).slice(0, 80)) {
        if (!SAFE_KEY.test(k) || BLOCKED_KEYS.has(k)) continue;
        const cleaned = HomeStudioService.sanitize(v, depth + 1, k);
        if (cleaned !== undefined) out[k] = cleaned;
      }
      return out;
    }
    return undefined;
  }
}
