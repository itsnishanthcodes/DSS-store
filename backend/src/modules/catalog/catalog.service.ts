import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { RedisService } from '../../services/redis/redis.service';
import { SupabaseService } from '../../services/supabase/supabase.service';
import { CloudflareService } from '../../services/cloudflare/cloudflare.service';
import { GetProductsQueryDto, SearchProductsQueryDto } from './dto/get-products.dto';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
import { CreateProductDto, UpdateProductDto, StockAdjustmentDto } from './dto/product.dto';
import { SEED_CATEGORIES, SEED_PRODUCTS } from './seed-catalog';

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  isActive: boolean;
  sortOrder?: number;
  productCount?: number;
  parentCategories?: string[];
}

export interface ProductVariantItem {
  id: string;
  productId: string;
  sku: string;
  size: string;
  color: string;
  price?: number;
  originalPrice?: number;
  stockQuantity: number;
  reservedQuantity: number;
  availableStock: number;
  lowStockThreshold: number;
  isActive: boolean;
}

export interface ProductImageItem {
  id: string;
  productId: string;
  url: string;
  altText?: string;
  position: number;
  isPrimary: boolean;
}

export interface ClothingProductItem {
  id: string;
  title: string;
  handle: string;
  description: string;
  category: string;
  price: number;
  originalPrice: number;
  discountPercentage: number;
  images: string[];
  featuredImage: string;
  sizes: string[];
  colors: string[];
  fabric: string;
  fit: string;
  careInstructions: string;
  stockQuantity: number;
  sizeStock: Record<string, number>;
  inStock: boolean;
  sku: string;
  tags: string[];
  vendor: string;
  status: 'draft' | 'published' | 'scheduled' | 'archived';
  publishedAt?: string;
  scheduledAt?: string;
  archivedAt?: string;
  seoTitle?: string;
  seoDescription?: string;
  variants?: ProductVariantItem[];
  productImages?: ProductImageItem[];
  rating?: number;
  reviewCount?: number;
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class CatalogService implements OnModuleInit {
  private readonly logger = new Logger(CatalogService.name);
  private products: ClothingProductItem[] = [];
  private categories: CategoryItem[] = [];

  /**
   * In-process snapshot freshness. Public reads used to re-run five full-table
   * queries on every Redis miss; now they reuse the snapshot for a short window
   * and concurrent callers share one in-flight sync. Writes always force a sync.
   */
  private lastSyncAt = 0;
  private syncInFlight: Promise<void> | null = null;
  private readonly syncMaxAgeMs = Math.max(
    0,
    Number(process.env.CATALOG_SYNC_MAX_AGE_MS ?? 15000) || 0,
  );

  constructor(
    private readonly redisService: RedisService,
    private readonly supabaseService: SupabaseService,
    private readonly cloudflareService: CloudflareService,
  ) {}

  async onModuleInit() {
    await this.initStoreCatalog();
  }

  private async initStoreCatalog() {
    for (let i = 0; i < 20; i++) {
      if (this.supabaseService.isPgConnected()) break;
      await new Promise((r) => setTimeout(r, 500));
    }
    if (!this.supabaseService.isPgConnected()) {
      this.loadSeedCatalog();
      return;
    }
    await this.syncFromDatabase(true);
  }

  /**
   * No database configured yet: serve the seeded DSS demo catalog from memory so
   * the storefront, cart and admin screens work end to end. Admin edits made in
   * this mode live in memory only and reset when the server restarts.
   */
  private loadSeedCatalog() {
    this.categories = SEED_CATEGORIES.map((c) => ({ ...c }));
    this.products = SEED_PRODUCTS.map((p) => ({
      ...p,
      variants: [],
      productImages: [],
    })) as ClothingProductItem[];
    this.logger.warn(
      `DATABASE_URL not set: serving the seeded demo catalog (${this.products.length} products, ${this.categories.length} categories).`,
    );
  }

  /**
   * Refresh the in-memory catalog snapshot from Postgres.
   * @param force skip the freshness window (use after any write).
   */
  async syncFromDatabase(force = false): Promise<void> {
    if (!this.supabaseService.isPgConnected()) {
      this.logger.warn('syncFromDatabase called but isPgConnected() is false');
      return;
    }

    if (!force && this.lastSyncAt > 0 && Date.now() - this.lastSyncAt < this.syncMaxAgeMs) {
      return;
    }

    // Coalesce concurrent callers onto one round trip. A forced sync that arrives
    // while a sync is running waits for it, then runs again so it sees its own write.
    if (this.syncInFlight) {
      await this.syncInFlight;
      if (!force) return;
    }

    const run = this.loadCatalogFromDatabase().finally(() => {
      if (this.syncInFlight === run) this.syncInFlight = null;
    });
    this.syncInFlight = run;
    await run;
  }

  private async loadCatalogFromDatabase(): Promise<void> {
    try {
      const [catRes, prodRes, varRes, imgRes, revRes] = await Promise.all([
        this.supabaseService.query<any>(
          `SELECT id, name, slug, description, image_url as "imageUrl", is_active as "isActive", sort_order as "sortOrder", parent_categories as "parentCategories" FROM categories ORDER BY sort_order ASC`,
        ),
        this.supabaseService.query<any>(
          `SELECT 
             id, title, handle, description, category_slug as category, price::float, original_price::float as "originalPrice",
             discount_percentage as "discountPercentage", images, featured_image as "featuredImage",
             sizes, colors, fabric, fit, care_instructions as "careInstructions",
             stock_quantity as "stockQuantity", size_stock as "sizeStock", in_stock as "inStock",
             sku, tags, vendor, status, published_at as "publishedAt", scheduled_at as "scheduledAt",
             archived_at as "archivedAt", seo_title as "seoTitle", seo_description as "seoDescription",
             created_at as "createdAt", updated_at as "updatedAt"
           FROM products ORDER BY created_at DESC`,
        ),
        this.supabaseService.query<any>(
          `SELECT 
             id, product_id as "productId", sku, size, color, price::float, original_price::float as "originalPrice",
             stock_quantity as "stockQuantity", reserved_quantity as "reservedQuantity",
             low_stock_threshold as "lowStockThreshold", is_active as "isActive"
           FROM product_variants ORDER BY size ASC`,
        ),
        this.supabaseService.query<any>(
          `SELECT id, product_id as "productId", url, alt_text as "altText", position, is_primary as "isPrimary"
           FROM product_images ORDER BY position ASC`,
        ),
        this.supabaseService.query<any>(
          `SELECT product_id as "productId", COUNT(*) as "reviewCount", COALESCE(AVG(rating), 0) as "avgRating"
           FROM product_reviews
           WHERE status = 'approved'
           GROUP BY product_id`,
        ).catch(() => ({ rows: [] })),
      ]);

      this.logger.log(`Synced from PG: ${catRes?.rows?.length || 0} cats, ${prodRes?.rows?.length || 0} prods, ${varRes?.rows?.length || 0} vars`);

      if (catRes?.rows) {
        this.categories = catRes.rows.map((c) => ({
          ...c,
          isActive: c.isActive !== false,
          parentCategories: Array.isArray(c.parentCategories) ? c.parentCategories : [],
        }));
      }

      const variantsByProd = new Map<string, ProductVariantItem[]>();
      if (varRes?.rows) {
        for (const row of varRes.rows) {
          const list = variantsByProd.get(row.productId) || [];
          list.push({
            ...row,
            stockQuantity: Number(row.stockQuantity) || 0,
            reservedQuantity: Number(row.reservedQuantity) || 0,
            availableStock: Math.max(0, (Number(row.stockQuantity) || 0) - (Number(row.reservedQuantity) || 0)),
            lowStockThreshold: Number(row.lowStockThreshold) || 5,
            isActive: row.isActive !== false,
          });
          variantsByProd.set(row.productId, list);
        }
      }

      const imagesByProd = new Map<string, ProductImageItem[]>();
      if (imgRes?.rows) {
        for (const row of imgRes.rows) {
          const list = imagesByProd.get(row.productId) || [];
          list.push(row);
          imagesByProd.set(row.productId, list);
        }
      }

      const reviewsByProd = new Map<string, { reviewCount: number; avgRating: number }>();
      if (revRes?.rows) {
        for (const row of revRes.rows) {
          reviewsByProd.set(row.productId, {
            reviewCount: Number(row.reviewCount) || 0,
            avgRating: Math.round((Number(row.avgRating) || 5.0) * 10) / 10,
          });
        }
      }

      if (prodRes?.rows) {
        this.products = prodRes.rows.map((p) => {
          const prodVariants = variantsByProd.get(p.id) || [];
          const prodImages = imagesByProd.get(p.id) || [];
          const prodReview = reviewsByProd.get(p.id);

          // Derive sizeStock and total stock from product_variants if available
          let sizeStock: Record<string, number> = {};
          let totalStock = Number(p.stockQuantity) || 0;

          if (prodVariants.length > 0) {
            sizeStock = {};
            totalStock = 0;
            for (const v of prodVariants) {
              sizeStock[v.size] = (sizeStock[v.size] || 0) + v.stockQuantity;
              totalStock += v.stockQuantity;
            }
          } else if (typeof p.sizeStock === 'object' && p.sizeStock !== null) {
            sizeStock = p.sizeStock;
          }

          const hasAvailableStock = prodVariants.length > 0
            ? prodVariants.some((v) => v.availableStock > 0)
            : totalStock > 0;

          return {
            ...p,
            price: Number(p.price),
            originalPrice: Number(p.originalPrice || p.price),
            stockQuantity: totalStock,
            inStock: Boolean(p.inStock) && hasAvailableStock,
            images: Array.isArray(p.images) && p.images.length > 0 ? p.images : [p.featuredImage],
            sizes: prodVariants.length > 0 ? [...new Set(prodVariants.map((v) => v.size))] : (Array.isArray(p.sizes) ? p.sizes : ['S', 'M', 'L', 'XL']),
            colors: prodVariants.length > 0 ? [...new Set(prodVariants.map((v) => v.color).filter((c) => c !== 'Standard'))] : (Array.isArray(p.colors) ? p.colors : ['Black']),
            tags: Array.isArray(p.tags) ? p.tags : ['New Drop'],
            status: p.status || 'published',
            sizeStock,
            variants: prodVariants,
            productImages: prodImages,
            rating: prodReview ? prodReview.avgRating : 5.0,
            reviewCount: prodReview ? prodReview.reviewCount : 0,
          };
        });
      }
      this.lastSyncAt = Date.now();
    } catch (err) {
      this.logger.warn(`Could not sync catalog from Supabase PostgreSQL: ${err.message}.`);
    }
  }

  /* =========================================================================
     CATEGORIES CRUD & CACHE INVALIDATION
  ========================================================================= */

  /**
   * Centralized catalog and merchandising cache invalidation
   */
  async invalidateCatalogCache(productId?: string, handle?: string): Promise<void> {
    // Any catalog write must be visible to the next read, not after the freshness window.
    this.lastSyncAt = 0;
    try {
      const keysToDel = [
        'catalog:categories',
        'catalog:categories:all',
        'catalog:featured',
        'cms:homepage',
      ];
      if (productId) keysToDel.push(`catalog:product:${productId.toLowerCase()}`);
      if (handle) keysToDel.push(`catalog:product:${handle.toLowerCase()}`);

      await Promise.all([
        this.redisService.delByPattern('catalog:products:list:*'),
        this.redisService.delByPattern('catalog:search:*'),
        ...keysToDel.map((k) => this.redisService.del(k)),
      ]);
      this.logger.log(`⚡ Invalidation executed for catalog and CMS caches.`);
    } catch (err) {
      this.logger.warn(`Error during catalog cache invalidation: ${err.message}`);
    }
  }

  async getCategories(): Promise<CategoryItem[]> {
    const cacheKey = 'catalog:categories:all';
    try {
      const cached = await this.redisService.get<CategoryItem[]>(cacheKey);
      if (cached && Array.isArray(cached) && cached.length > 0) {
        return cached;
      }
    } catch {}

    await this.syncFromDatabase();
    const result = this.categories.map((cat) => ({
      ...cat,
      productCount: this.products.filter((p) => p.category === cat.slug && p.status === 'published').length,
    }));

    try {
      await this.redisService.set(cacheKey, result, 600);
    } catch {}

    return result;
  }

  async getCategoryBySlug(slug: string): Promise<CategoryItem> {
    const cat = this.categories.find((c) => c.slug === slug || c.id === slug);
    if (!cat) throw new NotFoundException(`Category ${slug} not found.`);
    return {
      ...cat,
      productCount: this.products.filter((p) => p.category === cat.slug && p.status === 'published').length,
    };
  }

  async createCategory(dto: CreateCategoryDto): Promise<CategoryItem> {
    const existing = this.categories.find((c) => c.slug === dto.slug);
    if (existing) {
      throw new BadRequestException(`Category with slug "${dto.slug}" already exists.`);
    }

    const newCat: CategoryItem = {
      id: `cat-${Date.now()}`,
      name: dto.name,
      slug: dto.slug.toLowerCase().replace(/\s+/g, '-'),
      description: dto.description || '',
      imageUrl: dto.imageUrl || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800',
      isActive: dto.isActive !== false,
      sortOrder: this.categories.length + 1,
      productCount: 0,
      parentCategories: Array.isArray(dto.parentCategories) ? dto.parentCategories : [],
    };

    if (this.supabaseService.isPgConnected()) {
      try {
        const res = await this.supabaseService.query<{ id: string }>(
          `INSERT INTO categories (name, slug, description, image_url, is_active, sort_order, parent_categories)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (slug) DO UPDATE SET
             name = EXCLUDED.name,
             description = EXCLUDED.description,
             image_url = EXCLUDED.image_url,
             is_active = EXCLUDED.is_active,
             parent_categories = EXCLUDED.parent_categories
           RETURNING id`,
          [
            newCat.name,
            newCat.slug,
            newCat.description,
            newCat.imageUrl,
            newCat.isActive,
            newCat.sortOrder,
            newCat.parentCategories || [],
          ],
        );
        if (res.rows[0]?.id) newCat.id = res.rows[0].id;
      } catch (err) {
        this.logger.warn(`Could not persist category to Supabase PostgreSQL: ${err.message}`);
      }
    }

    this.categories.push(newCat);
    await this.invalidateCatalogCache();
    return newCat;
  }

  async updateCategory(id: string, dto: UpdateCategoryDto): Promise<CategoryItem> {
    const idx = this.categories.findIndex((c) => c.id === id || c.slug === id);
    if (idx === -1) throw new NotFoundException(`Category ${id} not found.`);

    const curr = this.categories[idx];
    const oldSlug = curr.slug;
    const newSlug = dto.slug ? dto.slug.toLowerCase().replace(/\s+/g, '-') : curr.slug;

    this.categories[idx] = {
      ...curr,
      ...(dto.name ? { name: dto.name } : {}),
      ...(dto.slug ? { slug: newSlug } : {}),
      ...(dto.description !== undefined ? { description: dto.description } : {}),
      ...(dto.imageUrl ? { imageUrl: dto.imageUrl } : {}),
      ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      ...(dto.parentCategories ? { parentCategories: dto.parentCategories } : {}),
    };

    // If slug changed, keep in-memory products synchronized
    if (oldSlug !== newSlug) {
      this.products.forEach((p) => {
        if (p.category === oldSlug) {
          p.category = newSlug;
        }
      });
    }

    if (this.supabaseService.isPgConnected()) {
      try {
        await this.supabaseService.query(
          `UPDATE categories SET
             name = COALESCE($1, name),
             slug = COALESCE($2, slug),
             description = COALESCE($3, description),
             image_url = COALESCE($4, image_url),
             is_active = COALESCE($5, is_active),
             parent_categories = COALESCE($6, parent_categories)
           WHERE id::text = $7 OR slug = $7`,
          [dto.name, dto.slug ? newSlug : null, dto.description, dto.imageUrl, dto.isActive, dto.parentCategories, id],
        );
      } catch (err) {
        this.logger.warn(`Could not update category in Supabase PostgreSQL: ${err.message}`);
      }
    }

    await this.invalidateCatalogCache();
    return this.categories[idx];
  }

  async deleteCategory(id: string): Promise<{ success: boolean; message: string }> {
    const idx = this.categories.findIndex((c) => c.id === id || c.slug === id);
    if (idx === -1) throw new NotFoundException(`Category ${id} not found.`);

    const deleted = this.categories.splice(idx, 1)[0];

    // Disassociate in-memory products from deleted category
    this.products.forEach((p) => {
      if (p.category === deleted.slug) {
        p.category = 'unassigned';
      }
    });

    if (this.supabaseService.isPgConnected()) {
      try {
        await this.supabaseService.query(
          `DELETE FROM categories WHERE id::text = $1 OR slug = $1`,
          [id],
        );
      } catch (err) {
        this.logger.warn(`Could not delete category from Supabase PostgreSQL: ${err.message}`);
      }
    }

    await this.invalidateCatalogCache();
    return { success: true, message: `Category "${deleted.name}" deleted successfully.` };
  }

  /* =========================================================================
     PRODUCTS CRUD & LIFECYCLE
  ========================================================================= */

  async getProducts(query: GetProductsQueryDto, includeNonPublished = false) {
    const isPublic = !includeNonPublished && (!query.status || query.status === 'published');
    const cacheKey = isPublic
      ? `catalog:products:list:${crypto.createHash('md5').update(JSON.stringify(query || {})).digest('hex')}`
      : null;

    if (cacheKey) {
      try {
        const cached = await this.redisService.get<any>(cacheKey);
        if (cached && cached.data && Array.isArray(cached.data)) {
          return cached;
        }
      } catch {}
    }

    await this.syncFromDatabase();
    let list = [...this.products];

    // Filter by publication status for public vs admin queries
    if (!includeNonPublished) {
      list = list.filter((p) => p.status === 'published');
    } else if (query.status && query.status !== 'all') {
      list = list.filter((p) => p.status === query.status);
    }

    // Filter by collection / category
    const cat = query.collection || query.category;
    if (cat && cat !== 'all') {
      const targetSlug = cat.toLowerCase();
      list = list.filter(
        (p) =>
          p.category.toLowerCase() === targetSlug ||
          p.category.toLowerCase().replace(/[-_]/g, ' ').includes(targetSlug.replace(/[-_]/g, ' ')),
      );
    }

    // Search query
    if (query.search) {
      const q = query.search.toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.sku?.toLowerCase().includes(q) ||
          p.fabric?.toLowerCase().includes(q) ||
          p.fit?.toLowerCase().includes(q) ||
          (p.variants || []).some((v) => v.sku.toLowerCase().includes(q) || v.size.toLowerCase().includes(q)),
      );
    }

    // Price filters
    if (query.minPrice !== undefined) {
      list = list.filter((p) => p.price >= (query.minPrice || 0));
    }
    if (query.maxPrice !== undefined) {
      list = list.filter((p) => p.price <= (query.maxPrice || Infinity));
    }

    // In-stock only filter
    if (query.inStockOnly) {
      list = list.filter((p) => p.inStock);
    }

    // Sort
    const sort = query.sort || 'featured';
    if (sort === 'price-asc') {
      list.sort((a, b) => a.price - b.price);
    } else if (sort === 'price-desc') {
      list.sort((a, b) => b.price - a.price);
    } else if (sort === 'discount') {
      list.sort((a, b) => b.discountPercentage - a.discountPercentage);
    }

    const total = list.length;
    const page = Math.max(1, query.page || 1);
    const limit = Math.max(1, query.limit || 24);
    const startIndex = (page - 1) * limit;
    const paginated = list.slice(startIndex, startIndex + limit);

    const result = {
      data: paginated.map((p) => ({
        ...p,
        cdnImage: this.cloudflareService.optimizeUrl(p.featuredImage, { width: 600, quality: 80 }),
      })),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };

    if (cacheKey) {
      try {
        await this.redisService.set(cacheKey, result, 180);
      } catch {}
    }

    return result;
  }

  /**
   * SEARCH & DISCOVERY SUGGESTIONS (Typeahead autocomplete)
   */
  async getSearchSuggestions(rawQuery?: string) {
    const q = (rawQuery || '').trim().toLowerCase();
    const cacheKey = `catalog:search:sug:${q}`;
    try {
      const cached = await this.redisService.get<any>(cacheKey);
      if (cached) return cached;
    } catch {}

    await this.syncFromDatabase();

    const popularTags = [
      'Silk Sarees',
      'Kurtis',
      'Veshtis',
      'Kurta Sets',
      'Kids Frocks',
      'Pattu Pavadai',
      'Festive',
    ];

    if (!q) {
      const defaultRes = {
        query: '',
        suggestions: popularTags.slice(0, 5),
        products: this.products.filter((p) => p.status === 'published').slice(0, 4).map((p) => ({
          id: p.id,
          title: p.title,
          handle: p.handle,
          price: p.price,
          originalPrice: p.originalPrice,
          category: p.category,
          featuredImage: p.featuredImage,
          cdnImage: this.cloudflareService.optimizeUrl(p.featuredImage, { width: 300, quality: 75 }),
        })),
        categories: this.categories.filter((c) => c.isActive).slice(0, 4),
        popularTags,
      };
      try {
        await this.redisService.set(cacheKey, defaultRes, 300);
      } catch {}
      return defaultRes;
    }

    // Match categories
    const matchedCats = this.categories.filter(
      (c) => c.isActive && (c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q)),
    );

    // Match products (fuzzy matching with typo tolerance)
    const matchedProducts = this.products.filter((p) => {
      if (p.status !== 'published') return false;
      const title = p.title.toLowerCase();
      const desc = (p.description || '').toLowerCase();
      const tags = (p.tags || []).map((t) => t.toLowerCase()).join(' ');
      const sku = (p.sku || '').toLowerCase();
      return (
        title.includes(q) ||
        desc.includes(q) ||
        tags.includes(q) ||
        sku.includes(q) ||
        (q.length >= 3 && (title.includes(q.slice(0, 3)) || tags.includes(q.slice(0, 3))))
      );
    });

    const suggestions = [
      ...matchedProducts.map((p) => p.title),
      ...matchedCats.map((c) => c.name),
      ...popularTags.filter((t) => t.toLowerCase().includes(q)),
    ].slice(0, 8);

    const result = {
      query: q,
      suggestions: [...new Set(suggestions)],
      products: matchedProducts.slice(0, 6).map((p) => ({
        id: p.id,
        title: p.title,
        handle: p.handle,
        price: p.price,
        originalPrice: p.originalPrice,
        category: p.category,
        featuredImage: p.featuredImage,
        cdnImage: this.cloudflareService.optimizeUrl(p.featuredImage, { width: 300, quality: 75 }),
      })),
      categories: matchedCats.slice(0, 4),
      popularTags,
    };

    try {
      await this.redisService.set(cacheKey, result, 300);
    } catch {}

    return result;
  }

  /**
   * ADVANCED SERVER SEARCH & DISCOVERY WITH FACETED FILTERING
   */
  async searchProducts(dto: SearchProductsQueryDto) {
    const cacheKey = `catalog:search:query:${crypto.createHash('md5').update(JSON.stringify(dto || {})).digest('hex')}`;
    try {
      const cached = await this.redisService.get<any>(cacheKey);
      if (cached && cached.data) return cached;
    } catch {}

    await this.syncFromDatabase();
    const q = (dto.q || '').trim().toLowerCase();
    let list = this.products.filter((p) => p.status === 'published');

    // 1. Text & Trigram Fuzzy Matching
    if (q) {
      list = list.filter((p) => {
        const title = p.title.toLowerCase();
        const desc = (p.description || '').toLowerCase();
        const sku = (p.sku || '').toLowerCase();
        const tags = (p.tags || []).map((t) => t.toLowerCase()).join(' ');
        const variants = (p.variants || []).map((v) => `${v.sku} ${v.size} ${v.color}`).join(' ').toLowerCase();

        return (
          title.includes(q) ||
          desc.includes(q) ||
          sku.includes(q) ||
          tags.includes(q) ||
          variants.includes(q) ||
          (q.length >= 4 && (title.includes(q.substring(0, 3)) || tags.includes(q.substring(0, 3))))
        );
      });
    }

    // 2. Faceted Filters
    if (dto.category) {
      const catSlug = dto.category.toLowerCase();
      list = list.filter((p) => p.category.toLowerCase() === catSlug);
    }

    if (dto.size) {
      const sizeReq = dto.size.toUpperCase();
      list = list.filter((p) =>
        (p.sizes || []).some((s) => s.toUpperCase() === sizeReq) ||
        (p.variants || []).some((v) => v.size.toUpperCase() === sizeReq && v.availableStock > 0),
      );
    }

    if (dto.color) {
      const colorReq = dto.color.toLowerCase();
      list = list.filter((p) =>
        (p.colors || []).some((c) => c.toLowerCase() === colorReq) ||
        (p.variants || []).some((v) => v.color.toLowerCase() === colorReq),
      );
    }

    if (dto.minPrice !== undefined) {
      list = list.filter((p) => p.price >= Number(dto.minPrice));
    }
    if (dto.maxPrice !== undefined) {
      list = list.filter((p) => p.price <= Number(dto.maxPrice));
    }

    if (dto.inStockOnly) {
      list = list.filter((p) => p.inStock);
    }

    // Calculate dynamic facets from matching pool
    const categoriesFacet = this.categories
      .filter((c) => c.isActive)
      .map((c) => ({
        name: c.name,
        slug: c.slug,
        count: list.filter((p) => p.category === c.slug).length,
      }))
      .filter((c) => c.count > 0);

    const allSizes = [...new Set(list.flatMap((p) => p.sizes || []))];
    const sizesFacet = allSizes.map((s) => ({
      size: s,
      count: list.filter((p) => (p.sizes || []).includes(s)).length,
    }));

    const prices = list.map((p) => p.price);
    const minPriceFacet = prices.length > 0 ? Math.min(...prices) : 0;
    const maxPriceFacet = prices.length > 0 ? Math.max(...prices) : 0;

    // 3. Sorting
    const sort = dto.sort || 'relevance';
    if (sort === 'price-asc') {
      list.sort((a, b) => a.price - b.price);
    } else if (sort === 'price-desc') {
      list.sort((a, b) => b.price - a.price);
    } else if (sort === 'discount') {
      list.sort((a, b) => b.discountPercentage - a.discountPercentage);
    } else if (sort === 'newest') {
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } else if (sort === 'relevance' && q) {
      list.sort((a, b) => {
        const aTitle = a.title.toLowerCase();
        const bTitle = b.title.toLowerCase();
        const aExact = aTitle === q ? 3 : (aTitle.startsWith(q) ? 2 : (aTitle.includes(q) ? 1 : 0));
        const bExact = bTitle === q ? 3 : (bTitle.startsWith(q) ? 2 : (bTitle.includes(q) ? 1 : 0));
        return bExact - aExact;
      });
    }

    let isFallback = false;
    let finalProducts = list;

    // 4. Zero Result Fallback: If 0 results, provide popular products as fallback
    if (list.length === 0 && q) {
      isFallback = true;
      finalProducts = this.products.filter((p) => p.status === 'published').slice(0, 8);
    }

    const total = list.length;
    const page = Math.max(1, Number(dto.page) || 1);
    const limit = Math.max(1, Number(dto.limit) || 24);
    const startIndex = (page - 1) * limit;
    const paginated = finalProducts.slice(startIndex, startIndex + limit);

    const searchResult = {
      query: q,
      totalMatches: total,
      fallbackSuggestions: isFallback,
      data: paginated.map((p) => ({
        ...p,
        cdnImage: this.cloudflareService.optimizeUrl(p.featuredImage, { width: 600, quality: 80 }),
      })),
      facets: {
        categories: categoriesFacet,
        sizes: sizesFacet,
        priceRange: {
          min: minPriceFacet,
          max: maxPriceFacet,
        },
      },
      pagination: {
        total: isFallback ? finalProducts.length : total,
        page,
        limit,
        totalPages: Math.ceil((isFallback ? finalProducts.length : total) / limit) || 1,
      },
    };

    try {
      await this.redisService.set(cacheKey, searchResult, 180);
    } catch {}

    return searchResult;
  }

  async getProductByHandle(handle: string, includeDraft = false): Promise<ClothingProductItem | null> {
    const cleanHandle = (handle || '').toLowerCase();
    const cacheKey = !includeDraft ? `catalog:product:${cleanHandle}` : null;
    if (cacheKey) {
      try {
        const cached = await this.redisService.get<ClothingProductItem>(cacheKey);
        if (cached) return cached;
      } catch {}
    }

    await this.syncFromDatabase();
    const product = this.products.find((p) => p.handle.toLowerCase() === cleanHandle || p.id.toLowerCase() === cleanHandle);
    if (!product) return null;
    if (!includeDraft && product.status !== 'published') return null;

    const result = {
      ...product,
      images: product.images.map((img) =>
        this.cloudflareService.optimizeUrl(img, { width: 900, quality: 85 }),
      ),
    };

    if (cacheKey) {
      try {
        await this.redisService.set(cacheKey, result, 300);
      } catch {}
    }

    return result;
  }

  async getProductById(id: string): Promise<ClothingProductItem | null> {
    await this.syncFromDatabase();
    return this.products.find((p) => p.id === id) || null;
  }

  async createProduct(dto: CreateProductDto, actorEmail = 'admin'): Promise<ClothingProductItem> {
    const existing = this.products.find((p) => p.handle === dto.handle);
    if (existing) {
      throw new BadRequestException(`Product with handle "${dto.handle}" already exists.`);
    }

    const discountPercentage =
      dto.originalPrice > dto.price
        ? Math.round(((dto.originalPrice - dto.price) / dto.originalPrice) * 100)
        : 0;

    const images = Array.isArray(dto.images) && dto.images.length > 0
      ? dto.images
      : (dto.featuredImage ? [dto.featuredImage] : []);

    const featuredImage = dto.featuredImage || (images.length > 0 ? images[0] : '');
    const cleanHandle = dto.handle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    // 1. Insert product into Supabase PostgreSQL
    let productId = `prod-${Date.now()}`;

    if (this.supabaseService.isPgConnected()) {
      try {
        const prodInsert = await this.supabaseService.query<{ id: string }>(
          `INSERT INTO products (
             title, handle, description, category_slug, price, original_price,
             images, featured_image, sizes, colors, fabric, fit, care_instructions,
             stock_quantity, size_stock, in_stock, sku, tags, vendor, status,
             scheduled_at, seo_title, seo_description
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)
           RETURNING id`,
          [
            dto.title,
            cleanHandle,
            dto.description || '',
            dto.category,
            Number(dto.price),
            Number(dto.originalPrice || dto.price),
            images,
            featuredImage,
            dto.sizes || ['S', 'M', 'L', 'XL'],
            dto.colors || [],
            dto.fabric || '100% Combed Cotton',
            dto.fit || 'Relaxed Fit',
            dto.careInstructions || '',
            Number(dto.stockQuantity || 0),
            dto.sizeStock ? JSON.stringify(dto.sizeStock) : '{}',
            Boolean(dto.inStock !== false),
            dto.sku || `DSS-${cleanHandle.toUpperCase()}`,
            dto.tags || ['New Drop'],
            'DSS TEXTILES',
            dto.status || 'published',
            dto.scheduledAt || null,
            dto.seoTitle || dto.title,
            dto.seoDescription || dto.description || '',
          ],
        );
        if (prodInsert.rows[0]?.id) productId = prodInsert.rows[0].id;

        // 2. Insert Variants if provided, or generate from sizes
        const variantList: any[] = [];
        if (Array.isArray(dto.variants) && dto.variants.length > 0) {
          for (const v of dto.variants) {
            variantList.push({
              sku: v.sku.toUpperCase(),
              size: v.size,
              color: v.color || 'Standard',
              price: v.price || Number(dto.price),
              originalPrice: v.originalPrice || Number(dto.originalPrice || dto.price),
              stock: v.stockQuantity,
              threshold: v.lowStockThreshold || 5,
            });
          }
        } else if (dto.sizeStock && Object.keys(dto.sizeStock).length > 0) {
          for (const [size, stock] of Object.entries(dto.sizeStock)) {
            const sku = `DSS-${cleanHandle.toUpperCase()}-${size.toUpperCase()}`;
            variantList.push({
              sku,
              size,
              color: (dto.colors && dto.colors[0]) || 'Standard',
              price: Number(dto.price),
              originalPrice: Number(dto.originalPrice || dto.price),
              stock: Math.max(0, Number(stock) || 0),
              threshold: 5,
            });
          }
        } else {
          for (const size of dto.sizes || ['S', 'M', 'L']) {
            const sku = `DSS-${cleanHandle.toUpperCase()}-${size.toUpperCase()}`;
            variantList.push({
              sku,
              size,
              color: (dto.colors && dto.colors[0]) || 'Standard',
              price: Number(dto.price),
              originalPrice: Number(dto.originalPrice || dto.price),
              stock: Math.max(0, Math.floor(Number(dto.stockQuantity || 30) / (dto.sizes?.length || 3))),
              threshold: 5,
            });
          }
        }

        // Insert variants and record initial stock in inventory_history
        for (const v of variantList) {
          const varInsert = await this.supabaseService.query<{ id: string }>(
            `INSERT INTO product_variants (product_id, sku, size, color, price, original_price, stock_quantity, low_stock_threshold)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             ON CONFLICT (product_id, size, color) DO UPDATE SET stock_quantity = EXCLUDED.stock_quantity
             RETURNING id`,
            [productId, v.sku, v.size, v.color, v.price, v.originalPrice, v.stock, v.threshold],
          );

          if (varInsert.rows[0]?.id) {
            await this.supabaseService.query(
              `INSERT INTO inventory_history (variant_id, product_id, change_quantity, previous_stock, new_stock, action_type, reason, actor_email)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
              [varInsert.rows[0].id, productId, v.stock, 0, v.stock, 'initial_seed', 'Product creation initial stock', actorEmail],
            );
          }
        }

        // 3. Insert images into product_images
        for (let idx = 0; idx < images.length; idx++) {
          await this.supabaseService.query(
            `INSERT INTO product_images (product_id, url, position, is_primary)
             VALUES ($1, $2, $3, $4)`,
            [productId, images[idx], idx, idx === 0],
          );
        }
      } catch (err) {
        this.logger.error(`Failed to create product in PostgreSQL: ${err.message}`);
        throw new BadRequestException('Could not save changes. Check the values and try again.');
      }
    }

    await this.syncFromDatabase(true);
    const created = await this.getProductById(productId);
    await this.invalidateCatalogCache(created?.id, created?.handle);
    return created!;
  }

  async updateProduct(id: string, dto: UpdateProductDto, actorEmail = 'admin'): Promise<ClothingProductItem> {
    await this.syncFromDatabase(true);
    const curr = this.products.find((p) => p.id === id || p.handle === id);
    if (!curr) throw new NotFoundException(`Product ${id} not found.`);

    const newPrice = dto.price !== undefined ? Number(dto.price) : curr.price;
    const newOrigPrice = dto.originalPrice !== undefined ? Number(dto.originalPrice) : curr.originalPrice;
    const cleanHandle = dto.handle
      ? dto.handle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      : curr.handle;

    if (this.supabaseService.isPgConnected()) {
      try {
        const images = Array.isArray(dto.images) && dto.images.length > 0
          ? dto.images
          : (dto.featuredImage ? [dto.featuredImage] : null);
        const featuredImage = dto.featuredImage || (images && images.length > 0 ? images[0] : null);

        await this.supabaseService.query(
          `UPDATE products SET
             title = COALESCE($1, title),
             handle = COALESCE($2, handle),
             description = COALESCE($3, description),
             category_slug = COALESCE($4, category_slug),
             price = COALESCE($5, price),
             original_price = COALESCE($6, original_price),
             fabric = COALESCE($7, fabric),
             fit = COALESCE($8, fit),
             care_instructions = COALESCE($9, care_instructions),
             featured_image = COALESCE($10, featured_image),
             status = COALESCE($11, status),
             scheduled_at = COALESCE($12, scheduled_at),
             seo_title = COALESCE($13, seo_title),
             seo_description = COALESCE($14, seo_description),
             images = COALESCE($15, images),
             sizes = COALESCE($16, sizes),
             colors = COALESCE($17, colors),
             size_stock = COALESCE($18, size_stock),
             tags = COALESCE($19, tags),
             updated_at = NOW()
           WHERE id = $20`,
          [
            dto.title,
            cleanHandle,
            dto.description,
            dto.category,
            newPrice,
            newOrigPrice,
            dto.fabric,
            dto.fit,
            dto.careInstructions,
            featuredImage,
            dto.status,
            dto.scheduledAt,
            dto.seoTitle,
            dto.seoDescription,
            images,
            dto.sizes,
            dto.colors,
            dto.sizeStock ? JSON.stringify(dto.sizeStock) : null,
            dto.tags,
            curr.id,
          ],
        );

        // Update product images gallery if provided
        if (images && images.length > 0) {
          await this.supabaseService.query(`DELETE FROM product_images WHERE product_id = $1`, [curr.id]);
          for (let idx = 0; idx < images.length; idx++) {
            await this.supabaseService.query(
              `INSERT INTO product_images (product_id, url, position, is_primary) VALUES ($1, $2, $3, $4)`,
              [curr.id, images[idx], idx, idx === 0],
            );
          }
        }

        // Update variants if provided in DTO
        if (Array.isArray(dto.variants) && dto.variants.length > 0) {
          const keepVariantSkus = new Set<string>();

          for (const v of dto.variants) {
            const sku = v.sku.toUpperCase();
            keepVariantSkus.add(sku);
            const varPrice = v.price !== undefined ? Number(v.price) : newPrice;
            const varOrigPrice = v.originalPrice !== undefined ? Number(v.originalPrice) : newOrigPrice;
            const varStock = Math.max(0, Number(v.stockQuantity) || 0);
            const varThreshold = v.lowStockThreshold || 5;

            const existingVar = await this.supabaseService.query<any>(
              `SELECT id, stock_quantity as "stockQuantity" FROM product_variants WHERE product_id = $1 AND (sku = $2 OR (size = $3 AND color = $4))`,
              [curr.id, sku, v.size, v.color || 'Standard'],
            );

            if (existingVar.rows[0]) {
              const oldStock = Number(existingVar.rows[0].stockQuantity);
              await this.supabaseService.query(
                `UPDATE product_variants SET
                   sku = $1, size = $2, color = $3, price = $4, original_price = $5,
                   stock_quantity = $6, low_stock_threshold = $7, is_active = $8, updated_at = NOW()
                 WHERE id = $9`,
                [sku, v.size, v.color || 'Standard', varPrice, varOrigPrice, varStock, varThreshold, v.isActive !== false, existingVar.rows[0].id],
              );

              if (oldStock !== varStock) {
                await this.supabaseService.query(
                  `INSERT INTO inventory_history (variant_id, product_id, change_quantity, previous_stock, new_stock, action_type, reason, actor_email)
                   VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                  [existingVar.rows[0].id, curr.id, varStock - oldStock, oldStock, varStock, 'manual_adjustment', 'Admin variant update', actorEmail],
                );
              }
            } else {
              // Insert new variant
              const insertRes = await this.supabaseService.query<{ id: string }>(
                `INSERT INTO product_variants (product_id, sku, size, color, price, original_price, stock_quantity, low_stock_threshold, is_active)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true)
                 ON CONFLICT (product_id, size, color) DO UPDATE SET
                   sku = EXCLUDED.sku, price = EXCLUDED.price, original_price = EXCLUDED.original_price,
                   stock_quantity = EXCLUDED.stock_quantity, low_stock_threshold = EXCLUDED.low_stock_threshold,
                   is_active = EXCLUDED.is_active, updated_at = NOW()
                 RETURNING id`,
                [curr.id, sku, v.size, v.color || 'Standard', varPrice, varOrigPrice, varStock, varThreshold],
              );
              if (insertRes.rows[0]?.id) {
                await this.supabaseService.query(
                  `INSERT INTO inventory_history (variant_id, product_id, change_quantity, previous_stock, new_stock, action_type, reason, actor_email)
                   VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                  [insertRes.rows[0].id, curr.id, varStock, 0, varStock, 'initial_seed', 'New variant added to product', actorEmail],
                );
              }
            }
          }

          // Deactivate or remove variants that are no longer part of this product's variant list
          if (keepVariantSkus.size > 0) {
            const skuList = Array.from(keepVariantSkus);
            const placeholders = skuList.map((_, i) => `$${i + 2}`).join(',');
            await this.supabaseService.query(
              `DELETE FROM product_variants WHERE product_id = $1 AND sku NOT IN (${placeholders})`,
              [curr.id, ...skuList],
            );
          }

          // Recalculate total product stock
          await this.supabaseService.query(
            `UPDATE products SET
               stock_quantity = COALESCE((SELECT SUM(stock_quantity) FROM product_variants WHERE product_id = $1 AND is_active = true), 0),
               in_stock = (COALESCE((SELECT SUM(stock_quantity) FROM product_variants WHERE product_id = $1 AND is_active = true), 0) > 0)
             WHERE id = $1`,
            [curr.id],
          );
        }
      } catch (err) {
        this.logger.error(`Could not update product in PostgreSQL: ${err.message}`);
        throw new BadRequestException('Could not save changes. Check the values and try again.');
      }
    }

    await this.syncFromDatabase(true);
    const updated = (await this.getProductById(curr.id))!;
    await this.invalidateCatalogCache(curr.id, curr.handle);
    if (updated.handle !== curr.handle) {
      await this.invalidateCatalogCache(updated.id, updated.handle);
    }
    return updated;
  }

  async setProductStatus(id: string, status: 'published' | 'draft' | 'scheduled' | 'archived', actorEmail = 'admin') {
    if (!['published', 'draft', 'scheduled', 'archived'].includes(status)) {
      throw new BadRequestException(`Invalid status "${status}".`);
    }

    if (this.supabaseService.isPgConnected()) {
      const isPublished = status === 'published';
      const isArchived = status === 'archived';

      await this.supabaseService.query(
        `UPDATE products SET
           status = $1,
           published_at = CASE WHEN $2 = true THEN NOW() ELSE published_at END,
           archived_at = CASE WHEN $3 = true THEN NOW() ELSE NULL END,
           updated_at = NOW()
         WHERE id::text = $4 OR handle = $4`,
        [status, isPublished, isArchived, id],
      );
    }
    await this.syncFromDatabase(true);
    await this.invalidateCatalogCache(id);
    return { success: true, status, message: `Product status updated to ${status}.` };
  }

  async deleteProduct(id: string): Promise<{ success: boolean; message: string }> {
    if (this.supabaseService.isPgConnected()) {
      await this.supabaseService.query(
        `DELETE FROM products WHERE id::text = $1 OR handle = $1`,
        [id],
      );
    }
    await this.syncFromDatabase(true);
    await this.invalidateCatalogCache(id);
    return { success: true, message: `Product deleted successfully.` };
  }

  /* =========================================================================
     INVENTORY MANAGEMENT, STOCK RESERVATIONS & HISTORY
  ========================================================================= */

  /**
   * Adjust variant inventory manually with audit reason
   */
  async adjustInventory(dto: StockAdjustmentDto, actorEmail = 'admin') {
    if (!this.supabaseService.isPgConnected()) {
      throw new BadRequestException('Database connection required for inventory adjustments.');
    }

    const varRes = await this.supabaseService.query<any>(
      `SELECT id, product_id as "productId", stock_quantity as "stockQuantity", sku, size, color
       FROM product_variants WHERE id::text = $1 OR sku = $1`,
      [dto.variantId],
    );

    if (varRes.rows.length === 0) {
      throw new NotFoundException(`Variant "${dto.variantId}" not found.`);
    }

    const variant = varRes.rows[0];
    const oldStock = Number(variant.stockQuantity);
    const newStock = Math.max(0, Number(dto.newStock));
    const delta = newStock - oldStock;

    // 1. Update variant stock
    await this.supabaseService.query(
      `UPDATE product_variants SET stock_quantity = $1, updated_at = NOW() WHERE id = $2`,
      [newStock, variant.id],
    );

    // 2. Record audit trail in inventory_history
    await this.supabaseService.query(
      `INSERT INTO inventory_history (variant_id, product_id, change_quantity, previous_stock, new_stock, action_type, reason, actor_email)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [variant.id, variant.productId, delta, oldStock, newStock, 'manual_adjustment', dto.reason, actorEmail],
    );

    // 3. Update total product stock
    await this.supabaseService.query(
      `UPDATE products SET
         stock_quantity = COALESCE((SELECT SUM(stock_quantity) FROM product_variants WHERE product_id = $1), 0),
         in_stock = (COALESCE((SELECT SUM(stock_quantity) FROM product_variants WHERE product_id = $1), 0) > 0)
       WHERE id = $1`,
      [variant.productId],
    );

    await this.syncFromDatabase(true);
    await this.invalidateCatalogCache(variant.productId);

    return {
      success: true,
      sku: variant.sku,
      previousStock: oldStock,
      newStock,
      changeQuantity: delta,
      reason: dto.reason,
    };
  }

  /**
   * Find product variant by productId and optional size/color
   */
  async findVariant(
    productId: string,
    size?: string,
    color?: string,
  ): Promise<{ id: string; sku: string; stockQuantity: number; reservedQuantity: number } | null> {
    if (this.supabaseService.isPgConnected()) {
      let sql = `SELECT id, sku, stock_quantity as "stockQuantity", reserved_quantity as "reservedQuantity"
                 FROM product_variants WHERE product_id = $1`;
      const params: any[] = [productId];
      if (size) {
        sql += ` AND UPPER(size) = UPPER($2)`;
        params.push(size);
      }
      try {
        const res = await this.supabaseService.query<any>(sql, params);
        if (res.rows[0]) return res.rows[0];
      } catch (err) {
        this.logger.warn(`Failed to query variant in database: ${err.message}`);
      }
    }

    const prod = this.products.find((p) => p.id === productId);
    if (!prod || !Array.isArray(prod.variants)) return null;
    const v = prod.variants.find((item) => !size || item.size.toUpperCase() === size.toUpperCase());
    return v
      ? {
          id: v.id,
          sku: v.sku,
          stockQuantity: v.stockQuantity,
          reservedQuantity: v.reservedQuantity || 0,
        }
      : null;
  }

  /**
   * Atomic inventory reservation for concurrent checkout protection
   */
  async reserveVariantStock(variantId: string, quantity: number): Promise<boolean> {
    if (!this.supabaseService.isPgConnected()) return true;

    const res = await this.supabaseService.query(
      `UPDATE product_variants
       SET reserved_quantity = reserved_quantity + $1, updated_at = NOW()
       WHERE (id::text = $2 OR sku = $2)
         AND (stock_quantity - reserved_quantity) >= $1
       RETURNING id, stock_quantity as "stockQuantity", reserved_quantity as "reservedQuantity"`,
      [quantity, variantId],
    );

    return res.rows.length > 0;
  }

  /**
   * Release reserved stock on payment cancellation, failure or timeout
   */
  async releaseReservedStock(variantId: string, quantity: number): Promise<void> {
    if (!this.supabaseService.isPgConnected()) return;

    await this.supabaseService.query(
      `UPDATE product_variants
       SET reserved_quantity = GREATEST(0, reserved_quantity - $1), updated_at = NOW()
       WHERE (id::text = $2 OR sku = $2)`,
      [quantity, variantId],
    );
  }

  /**
   * Commit reserved stock when order is paid/confirmed (deduct from actual stock)
   */
  async commitReservedStock(variantId: string, quantity: number, orderId?: string, actorEmail = 'checkout'): Promise<void> {
    if (!this.supabaseService.isPgConnected()) return;

    const res = await this.supabaseService.query<any>(
      `UPDATE product_variants
       SET stock_quantity = GREATEST(0, stock_quantity - $1),
           reserved_quantity = GREATEST(0, reserved_quantity - $1),
           updated_at = NOW()
       WHERE (id::text = $2 OR sku = $2)
       RETURNING id, product_id as "productId", stock_quantity as "stockQuantity"`,
      [quantity, variantId],
    );

    if (res.rows[0]) {
      const v = res.rows[0];
      const newStock = Number(v.stockQuantity);
      const isUuid = Boolean(orderId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId));
      const reasonText = orderId ? `Order ${orderId} confirmed stock deduction` : 'Order confirmed stock deduction';
      try {
        await this.supabaseService.query(
          `INSERT INTO inventory_history (variant_id, product_id, change_quantity, previous_stock, new_stock, action_type, reason, order_id, actor_email)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [v.id, v.productId, -quantity, newStock + quantity, newStock, 'order_fulfilled', reasonText, isUuid ? orderId : null, actorEmail],
        );
      } catch (e) {
        this.logger.warn(`Could not write inventory_history audit log: ${e.message}`);
      }

      // Refresh product aggregate
      await this.supabaseService.query(
        `UPDATE products SET
           stock_quantity = COALESCE((SELECT SUM(stock_quantity) FROM product_variants WHERE product_id = $1), 0),
           in_stock = (COALESCE((SELECT SUM(stock_quantity) FROM product_variants WHERE product_id = $1), 0) > 0)
         WHERE id = $1`,
        [v.productId],
      );
    }
  }

  /**
   * Get complete inventory overview: low stock alerts, valuation, all variants
   */
  async getInventoryOverview() {
    if (!this.supabaseService.isPgConnected()) {
      return { totalVariants: 0, lowStockCount: 0, outOfStockCount: 0, variants: [] };
    }

    const [variantsRes, summaryRes] = await Promise.all([
      this.supabaseService.query<any>(
        `SELECT 
           v.id, v.sku, v.size, v.color, v.stock_quantity as "stockQuantity",
           v.reserved_quantity as "reservedQuantity", (v.stock_quantity - v.reserved_quantity) as "availableStock",
           v.low_stock_threshold as "lowStockThreshold", v.is_active as "isActive",
           p.id as "productId", p.title as "productTitle", p.handle as "productHandle",
           COALESCE(v.price, p.price) as price, p.featured_image as "featuredImage"
         FROM product_variants v
         JOIN products p ON v.product_id = p.id
         ORDER BY v.stock_quantity ASC, p.title ASC`,
      ),
      this.supabaseService.query<any>(
        `SELECT 
           COUNT(*) as "totalVariants",
           COUNT(*) FILTER (WHERE v.stock_quantity = 0) as "outOfStockCount",
           COUNT(*) FILTER (WHERE v.stock_quantity > 0 AND v.stock_quantity <= v.low_stock_threshold) as "lowStockCount",
           SUM(v.stock_quantity * COALESCE(v.price, p.price)) as "totalValuation"
         FROM product_variants v
         JOIN products p ON v.product_id = p.id`,
      ),
    ]);

    const summary = summaryRes.rows[0] || {};

    return {
      totalVariants: Number(summary.totalVariants) || 0,
      lowStockCount: Number(summary.lowStockCount) || 0,
      outOfStockCount: Number(summary.outOfStockCount) || 0,
      totalValuation: Number(summary.totalValuation) || 0,
      variants: variantsRes.rows,
    };
  }

  /**
   * Get audit log history of stock movements
   */
  async getInventoryHistory(limit = 50, page = 1) {
    if (!this.supabaseService.isPgConnected()) {
      return { history: [], total: 0 };
    }

    const offset = (page - 1) * limit;

    const [rowsRes, countRes] = await Promise.all([
      this.supabaseService.query<any>(
        `SELECT 
           h.id, h.variant_id as "variantId", h.product_id as "productId",
           h.change_quantity as "changeQuantity", h.previous_stock as "previousStock",
           h.new_stock as "newStock", h.action_type as "actionType", h.reason,
           h.actor_email as "actorEmail", h.order_id as "orderId", h.created_at as "createdAt",
           v.sku, v.size, v.color, p.title as "productTitle"
         FROM inventory_history h
         JOIN product_variants v ON h.variant_id = v.id
         JOIN products p ON h.product_id = p.id
         ORDER BY h.created_at DESC
         LIMIT $1 OFFSET $2`,
        [limit, offset],
      ),
      this.supabaseService.query<{ count: string }>(
        `SELECT COUNT(*) FROM inventory_history`,
      ),
    ]);

    return {
      history: rowsRes.rows,
      total: Number(countRes.rows[0]?.count) || 0,
      page,
      limit,
    };
  }

  /* Legacy stock helper backwards compatibility */
  checkStockAvailable(productId: string, quantity: number, size?: string): boolean {
    const prod = this.products.find((p) => String(p.id) === String(productId) || p.handle === productId);
    if (!prod || !prod.inStock || prod.stockQuantity < quantity) return false;
    if (size && prod.sizeStock && prod.sizeStock[size] !== undefined) {
      return prod.sizeStock[size] >= quantity;
    }
    return true;
  }

  reduceStock(productId: string, quantity: number, size?: string) {
    const prod = this.products.find((p) => String(p.id) === String(productId) || p.handle === productId);
    if (!prod) throw new NotFoundException(`Product ${productId} not found.`);

    if (prod.variants && prod.variants.length > 0) {
      const match = prod.variants.find((v) => !size || v.size === size);
      if (match) {
        this.commitReservedStock(match.id, quantity, undefined, 'order_direct');
        return { success: true, remainingStock: match.stockQuantity - quantity, inStock: true };
      }
    }

    prod.stockQuantity = Math.max(0, prod.stockQuantity - quantity);
    if (size && prod.sizeStock && prod.sizeStock[size] !== undefined) {
      prod.sizeStock[size] = Math.max(0, prod.sizeStock[size] - quantity);
    }
    return { success: true, remainingStock: prod.stockQuantity, inStock: prod.stockQuantity > 0 };
  }

  async getFeatured() {
    const normalize = (t: string) => (t || '').toLowerCase().replace(/[-_\s]+/g, '');
    const published = this.products.filter((p) => p.status === 'published');
    const featured = published.filter((p) => (p.tags || []).some((t) => normalize(t) === 'featured'));
    const bestSellers = published.filter((p) => (p.tags || []).some((t) => normalize(t) === 'bestseller' || normalize(t) === 'topseller'));
    const newArrivals = published.filter((p) => (p.tags || []).some((t) => normalize(t) === 'newarrival' || normalize(t) === 'newdrop'));

    return {
      featured: featured.length > 0 ? featured : published.slice(0, 4),
      bestSellers: bestSellers.length > 0 ? bestSellers : published.slice(0, 4),
      newArrivals: newArrivals.length > 0 ? newArrivals : published.slice(0, 4),
      newDrops: newArrivals.length > 0 ? newArrivals : published.slice(0, 4),
      all: published,
    };
  }

  getAllProductsRaw(): ClothingProductItem[] {
    return this.products;
  }

  getAllCategoriesRaw(): CategoryItem[] {
    return this.categories;
  }
}
