import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { promises as fs } from 'fs';
import * as path from 'path';
import { SupabaseService } from '../../services/supabase/supabase.service';

export const BANNER_DEPARTMENTS = ['men', 'women', 'kids'] as const;
export type BannerDepartment = (typeof BANNER_DEPARTMENTS)[number];
/** Two photos per department hero: [left, right]. An empty string means "use the fallback". */
export type DeptBanners = Record<BannerDepartment, [string, string]>;

export interface DeptBannersRecord {
  banners: DeptBanners;
  updatedAt: string | null;
  storage: 'database' | 'file' | 'none';
}

const SECTION_KEY = 'dept_banners';
const SECTION_TYPE = 'dept_banners';
const MAX_URL = 1000;
// Absolute http(s) links, or site paths such as /assets/home/door-men.webp.
const SAFE_URL = /^(https?:\/\/[^\s"'<>\\]+|\/(?!\/)[^\s"'<>\\]*)$/i;

/**
 * Department banner photos: the two pictures in the top banner of the Men, Women
 * and Kids pages, chosen by an admin.
 *
 * Stored as one inactive row in homepage_sections (section_key 'dept_banners'), the same way
 * Home Studio is kept. Without a database it falls back to storage/dept-banners.json.
 */
@Injectable()
export class DeptBannersService {
  private readonly logger = new Logger(DeptBannersService.name);
  private readonly filePath = path.resolve(process.cwd(), 'storage', 'dept-banners.json');

  constructor(private readonly supabaseService: SupabaseService) {}

  static empty(): DeptBanners {
    return { men: ['', ''], women: ['', ''], kids: ['', ''] };
  }

  /** Accepts only { men|women|kids: [url, url] } with safe URLs; anything else becomes ''. */
  static sanitize(raw: unknown): DeptBanners {
    const out = DeptBannersService.empty();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const dept of BANNER_DEPARTMENTS) {
      const list = (raw as Record<string, unknown>)[dept];
      if (!Array.isArray(list)) continue;
      for (const i of [0, 1]) {
        const v = list[i];
        const url = typeof v === 'string' ? v.trim() : '';
        out[dept][i] = url && url.length <= MAX_URL && SAFE_URL.test(url) ? url : '';
      }
    }
    return out;
  }

  async get(): Promise<DeptBannersRecord> {
    if (this.supabaseService.isPgConnected()) {
      try {
        const res = await this.supabaseService.query<{ display_config: any; updated_at: string }>(
          `SELECT display_config, updated_at FROM homepage_sections WHERE section_key = $1 LIMIT 1`,
          [SECTION_KEY],
        );
        const row = res.rows[0];
        return {
          banners: DeptBannersService.sanitize(row?.display_config),
          updatedAt: row?.updated_at ? new Date(row.updated_at).toISOString() : null,
          storage: 'database',
        };
      } catch (err) {
        this.logger.warn(`Reading department banners from the database failed, using the local file: ${err.message}`);
      }
    }
    return this.readFile();
  }

  async save(raw: unknown): Promise<DeptBannersRecord> {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new BadRequestException('Department banners must be an object with men, women and kids.');
    }
    const banners = DeptBannersService.sanitize(raw);
    const json = JSON.stringify(banners);

    if (this.supabaseService.isPgConnected()) {
      try {
        await this.supabaseService.query(
          `INSERT INTO homepage_sections (section_key, title, section_type, sort_order, is_active, display_config)
           VALUES ($1, 'Department banners', $2, 0, false, $3::jsonb)
           ON CONFLICT (section_key)
           DO UPDATE SET display_config = EXCLUDED.display_config, updated_at = NOW()`,
          [SECTION_KEY, SECTION_TYPE, json],
        );
        return this.get();
      } catch (err) {
        this.logger.error(`Saving department banners to the database failed, using the local file: ${err.message}`);
      }
    }

    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify({ banners, updatedAt: new Date().toISOString() }, null, 2), 'utf8');
    await fs.rename(tmp, this.filePath);
    return this.readFile();
  }

  private async readFile(): Promise<DeptBannersRecord> {
    try {
      const data = JSON.parse(await fs.readFile(this.filePath, 'utf8'));
      return {
        banners: DeptBannersService.sanitize(data?.banners),
        updatedAt: typeof data?.updatedAt === 'string' ? data.updatedAt : null,
        storage: 'file',
      };
    } catch {
      return { banners: DeptBannersService.empty(), updatedAt: null, storage: 'none' };
    }
  }
}
