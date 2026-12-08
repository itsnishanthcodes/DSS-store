import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../../services/supabase/supabase.service';
import { RedisService } from '../../services/redis/redis.service';
import { CatalogService } from '../catalog/catalog.service';
import {
  CreateBannerDto,
  CreateSectionDto,
  ReorderItemDto,
  UpdateBannerDto,
  UpdateSectionDto,
} from './dto/section.dto';
import {
  HomepageBanner,
  HomepagePayload,
  HomepageSection,
} from './cms.interface';

@Injectable()
export class CmsService {
  private readonly logger = new Logger(CmsService.name);
  private static readonly CACHE_KEY_HOMEPAGE = 'cms:homepage';
  private static readonly CACHE_TTL_SECONDS = 3600; // 1 hour

  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly redisService: RedisService,
    private readonly catalogService: CatalogService,
  ) {}

  /* =========================================================================
     PUBLIC STOREFRONT METHODS
  ========================================================================= */

  /**
   * Retrieves the dynamic, fully populated homepage payload.
   * Checks Redis cache first; falls back to database query and populates products.
   */
  async getHomepageData(): Promise<HomepagePayload> {
    // 1. Check Redis cache
    try {
      const cached = await this.redisService.get<HomepagePayload>(
        CmsService.CACHE_KEY_HOMEPAGE,
      );
      if (cached && cached.sections && Array.isArray(cached.sections)) {
        return cached;
      }
    } catch (err) {
      this.logger.warn(`Redis cache get failed for homepage: ${err.message}`);
    }

    // 2. Fetch active sections from Postgres
    let sections: HomepageSection[] = [];
    let banners: HomepageBanner[] = [];

    if (this.supabaseService.isPgConnected()) {
      try {
        // Sections and banners are independent: fetch them in one parallel round trip.
        const [secRes, banRes] = await Promise.all([
          this.supabaseService.query<HomepageSection>(
            `SELECT 
               id, section_key, title, subtitle, section_type, sort_order, is_active,
               starts_at, ends_at, display_config, created_at, updated_at
             FROM homepage_sections
             WHERE is_active = true 
               AND (starts_at IS NULL OR starts_at <= NOW()) 
               AND (ends_at IS NULL OR ends_at >= NOW())
             ORDER BY sort_order ASC`,
          ),
          this.supabaseService.query<HomepageBanner>(
            `SELECT 
               id, section_id, title, subtitle, highlight_text, description,
               cta_text, cta_url, desktop_image_url, mobile_image_url,
               bg_gradient, product_id, sort_order, is_active, created_at, updated_at
             FROM homepage_banners
             WHERE is_active = true
             ORDER BY sort_order ASC`,
          ),
        ]);
        sections = secRes.rows;
        banners = banRes.rows;
      } catch (err) {
        this.logger.error(`Database error fetching homepage sections: ${err.message}`);
      }
    }

    // 3. Attach banners to sections
    const bannerMap = new Map<string, HomepageBanner[]>();
    for (const b of banners) {
      if (!bannerMap.has(b.section_id)) {
        bannerMap.set(b.section_id, []);
      }
      bannerMap.get(b.section_id)!.push(b);
    }

    // 4. Fetch published products for populating product-based sections
    const { data: allProducts } = await this.catalogService.getProducts(
      { limit: 100 } as any,
      false,
    );

    const normalizeTag = (t: string) => (t || '').toLowerCase().replace(/[-_\s]+/g, '');

    for (const sec of sections) {
      sec.banners = bannerMap.get(sec.id) || [];

      const cfg = sec.display_config || {};
      const limit = Number(cfg.limit) || 8;

      if (sec.section_type === 'product_grid') {
        const mode = cfg.selection_mode || 'tag';

        if (mode === 'tag' && cfg.filter_tag) {
          const targetTag = normalizeTag(cfg.filter_tag);
          sec.products = allProducts
            .filter((p) => (p.tags || []).some((t) => normalizeTag(t) === targetTag))
            .slice(0, limit);
        } else if (mode === 'category' && cfg.category_slug) {
          sec.products = allProducts
            .filter((p) => p.category === cfg.category_slug)
            .slice(0, limit);
        } else if (mode === 'manual' && Array.isArray(cfg.product_ids)) {
          const idSet = new Set(cfg.product_ids);
          sec.products = allProducts.filter((p) => idSet.has(p.id));
        } else {
          // Default: all published products limited
          sec.products = allProducts.slice(0, limit);
        }
      } else if (sec.section_type === 'deal_of_the_day') {
        // Provide top seller or first product
        sec.products = allProducts.slice(0, 1);
      }
    }

    const payload: HomepagePayload = {
      sections,
      cached_at: new Date().toISOString(),
    };

    // 5. Cache in Redis
    try {
      await this.redisService.set(
        CmsService.CACHE_KEY_HOMEPAGE,
        payload,
        CmsService.CACHE_TTL_SECONDS,
      );
    } catch (err) {
      this.logger.warn(`Failed to cache homepage in Redis: ${err.message}`);
    }

    return payload;
  }

  /* =========================================================================
     ADMIN CMS MANAGEMENT METHODS
  ========================================================================= */

  /**
   * Returns all sections (including inactive and scheduled) along with all their banners
   */
  async getAllSections(): Promise<HomepageSection[]> {
    if (!this.supabaseService.isPgConnected()) {
      return [];
    }

    const secRes = await this.supabaseService.query<HomepageSection>(
      `SELECT 
         id, section_key, title, subtitle, section_type, sort_order, is_active,
         starts_at, ends_at, display_config, created_at, updated_at
       FROM homepage_sections
       WHERE section_type NOT IN ('home_studio', 'dept_banners')
       ORDER BY sort_order ASC, created_at ASC`,
    );

    const banRes = await this.supabaseService.query<HomepageBanner>(
      `SELECT 
         id, section_id, title, subtitle, highlight_text, description,
         cta_text, cta_url, desktop_image_url, mobile_image_url,
         bg_gradient, product_id, sort_order, is_active, created_at, updated_at
       FROM homepage_banners
       ORDER BY sort_order ASC, created_at ASC`,
    );

    const bannerMap = new Map<string, HomepageBanner[]>();
    for (const b of banRes.rows) {
      if (!bannerMap.has(b.section_id)) {
        bannerMap.set(b.section_id, []);
      }
      bannerMap.get(b.section_id)!.push(b);
    }

    return secRes.rows.map((sec) => ({
      ...sec,
      banners: bannerMap.get(sec.id) || [],
    }));
  }

  /**
   * Create a new homepage section
   */
  async createSection(dto: CreateSectionDto): Promise<HomepageSection> {
    if (!this.supabaseService.isPgConnected()) {
      throw new BadRequestException('Database not connected');
    }

    const sortOrder =
      dto.sort_order ??
      (await this.getNextSortOrder('homepage_sections'));

    const res = await this.supabaseService.query<HomepageSection>(
      `INSERT INTO homepage_sections (
         section_key, title, subtitle, section_type, sort_order,
         is_active, starts_at, ends_at, display_config
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        dto.section_key,
        dto.title,
        dto.subtitle || null,
        dto.section_type,
        sortOrder,
        dto.is_active ?? true,
        dto.starts_at || null,
        dto.ends_at || null,
        JSON.stringify(dto.display_config || {}),
      ],
    );

    await this.invalidateCache();
    return res.rows[0];
  }

  /**
   * Update an existing homepage section
   */
  async updateSection(id: string, dto: UpdateSectionDto): Promise<HomepageSection> {
    if (!this.supabaseService.isPgConnected()) {
      throw new BadRequestException('Database not connected');
    }

    const currentRes = await this.supabaseService.query<HomepageSection>(
      'SELECT * FROM homepage_sections WHERE id = $1',
      [id],
    );
    if (!currentRes.rows.length) {
      throw new NotFoundException(`Homepage section with id ${id} not found`);
    }

    const current = currentRes.rows[0];

    const res = await this.supabaseService.query<HomepageSection>(
      `UPDATE homepage_sections SET
         title = COALESCE($1, title),
         subtitle = COALESCE($2, subtitle),
         section_type = COALESCE($3, section_type),
         sort_order = COALESCE($4, sort_order),
         is_active = COALESCE($5, is_active),
         starts_at = $6,
         ends_at = $7,
         display_config = COALESCE($8, display_config),
         updated_at = NOW()
       WHERE id = $9
       RETURNING *`,
      [
        dto.title ?? null,
        dto.subtitle !== undefined ? dto.subtitle : null,
        dto.section_type ?? null,
        dto.sort_order ?? null,
        dto.is_active !== undefined ? dto.is_active : null,
        dto.starts_at !== undefined ? dto.starts_at : current.starts_at,
        dto.ends_at !== undefined ? dto.ends_at : current.ends_at,
        dto.display_config ? JSON.stringify(dto.display_config) : null,
        id,
      ],
    );

    await this.invalidateCache();
    return res.rows[0];
  }

  /**
   * Delete a homepage section
   */
  async deleteSection(id: string): Promise<{ success: boolean; message: string }> {
    if (!this.supabaseService.isPgConnected()) {
      throw new BadRequestException('Database not connected');
    }

    const res = await this.supabaseService.query(
      'DELETE FROM homepage_sections WHERE id = $1 RETURNING id',
      [id],
    );

    if (!res.rowCount) {
      throw new NotFoundException(`Homepage section with id ${id} not found`);
    }

    await this.invalidateCache();
    return { success: true, message: `Homepage section ${id} deleted successfully` };
  }

  /**
   * Reorder homepage sections in bulk
   */
  async reorderSections(items: ReorderItemDto[]): Promise<{ success: boolean }> {
    if (!this.supabaseService.isPgConnected()) {
      throw new BadRequestException('Database not connected');
    }

    for (const item of items) {
      await this.supabaseService.query(
        'UPDATE homepage_sections SET sort_order = $1, updated_at = NOW() WHERE id = $2',
        [item.sort_order, item.id],
      );
    }

    await this.invalidateCache();
    return { success: true };
  }

  /**
   * Create a new homepage banner under a section
   */
  async createBanner(dto: CreateBannerDto): Promise<HomepageBanner> {
    if (!this.supabaseService.isPgConnected()) {
      throw new BadRequestException('Database not connected');
    }

    const sortOrder =
      dto.sort_order ??
      (await this.getNextSortOrder('homepage_banners', 'section_id', dto.section_id));

    const res = await this.supabaseService.query<HomepageBanner>(
      `INSERT INTO homepage_banners (
         section_id, title, subtitle, highlight_text, description,
         cta_text, cta_url, desktop_image_url, mobile_image_url,
         bg_gradient, product_id, sort_order, is_active
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING *`,
      [
        dto.section_id,
        dto.title,
        dto.subtitle || null,
        dto.highlight_text || null,
        dto.description || null,
        dto.cta_text || null,
        dto.cta_url || null,
        dto.desktop_image_url,
        dto.mobile_image_url || null,
        dto.bg_gradient || 'from-neutral-950 via-neutral-900 to-neutral-950',
        dto.product_id || null,
        sortOrder,
        dto.is_active ?? true,
      ],
    );

    await this.invalidateCache();
    return res.rows[0];
  }

  /**
   * Update an existing banner
   */
  async updateBanner(id: string, dto: UpdateBannerDto): Promise<HomepageBanner> {
    if (!this.supabaseService.isPgConnected()) {
      throw new BadRequestException('Database not connected');
    }

    const res = await this.supabaseService.query<HomepageBanner>(
      `UPDATE homepage_banners SET
         title = COALESCE($1, title),
         subtitle = COALESCE($2, subtitle),
         highlight_text = COALESCE($3, highlight_text),
         description = COALESCE($4, description),
         cta_text = COALESCE($5, cta_text),
         cta_url = COALESCE($6, cta_url),
         desktop_image_url = COALESCE($7, desktop_image_url),
         mobile_image_url = COALESCE($8, mobile_image_url),
         bg_gradient = COALESCE($9, bg_gradient),
         product_id = COALESCE($10, product_id),
         sort_order = COALESCE($11, sort_order),
         is_active = COALESCE($12, is_active),
         updated_at = NOW()
       WHERE id = $13
       RETURNING *`,
      [
        dto.title ?? null,
        dto.subtitle ?? null,
        dto.highlight_text ?? null,
        dto.description ?? null,
        dto.cta_text ?? null,
        dto.cta_url ?? null,
        dto.desktop_image_url ?? null,
        dto.mobile_image_url ?? null,
        dto.bg_gradient ?? null,
        dto.product_id ?? null,
        dto.sort_order ?? null,
        dto.is_active !== undefined ? dto.is_active : null,
        id,
      ],
    );

    if (!res.rows.length) {
      throw new NotFoundException(`Banner with id ${id} not found`);
    }

    await this.invalidateCache();
    return res.rows[0];
  }

  /**
   * Delete a banner
   */
  async deleteBanner(id: string): Promise<{ success: boolean; message: string }> {
    if (!this.supabaseService.isPgConnected()) {
      throw new BadRequestException('Database not connected');
    }

    const res = await this.supabaseService.query(
      'DELETE FROM homepage_banners WHERE id = $1 RETURNING id',
      [id],
    );

    if (!res.rowCount) {
      throw new NotFoundException(`Banner with id ${id} not found`);
    }

    await this.invalidateCache();
    return { success: true, message: `Banner ${id} deleted successfully` };
  }

  /**
   * Invalidate Redis homepage payload cache
   */
  async invalidateCache(): Promise<void> {
    try {
      await this.redisService.del(CmsService.CACHE_KEY_HOMEPAGE);
      this.logger.log('⚡ Redis cache invalidated for homepage payload');
    } catch (err) {
      this.logger.warn(`Failed to invalidate homepage cache: ${err.message}`);
    }
  }

  /**
   * Helper to compute next sort order
   */
  private async getNextSortOrder(
    table: string,
    filterCol?: string,
    filterVal?: string,
  ): Promise<number> {
    let sql = `SELECT COALESCE(MAX(sort_order), 0) + 1 as next_order FROM ${table}`;
    const params: any[] = [];
    if (filterCol && filterVal) {
      sql += ` WHERE ${filterCol} = $1`;
      params.push(filterVal);
    }
    const res = await this.supabaseService.query<{ next_order: number }>(sql, params);
    return res.rows[0]?.next_order || 1;
  }
}
