import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  hashPassword as hashPasswordSecure,
  isProduction,
  requireSecret,
  safeEqual,
  signJwt,
  verifyPasswordHash,
} from '../../common/security/security.util';
import { randomBytes } from 'crypto';
import { AdminLoginDto } from './dto/admin-login.dto';
import { CreateAdminUserDto, UpdateAdminUserDto } from './dto/admin-user.dto';
import { OrdersService } from '../orders/orders.service';
import { CatalogService, ClothingProductItem, CategoryItem } from '../catalog/catalog.service';
import { SupabaseService } from '../../services/supabase/supabase.service';
import { UpdateInventoryDto } from './dto/update-inventory.dto';
import { CreateCategoryDto, UpdateCategoryDto } from '../catalog/dto/category.dto';
import { CreateProductDto, UpdateProductDto, StockAdjustmentDto } from '../catalog/dto/product.dto';
import { PromotionsService } from '../promotions/promotions.service';
import { CreatePromotionDto, UpdatePromotionDto } from '../promotions/dto/promotion.dto';
import { CustomerService } from '../customer/customer.service';
import { AuditLogService } from './audit-log.service';

@Injectable()
export class AdminService implements OnModuleInit {
  private readonly logger = new Logger(AdminService.name);
  private adminEmail: string;
  private adminPass: string | null;
  private jwtSecret: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly ordersService: OrdersService,
    private readonly catalogService: CatalogService,
    private readonly supabaseService: SupabaseService,
    private readonly promotionsService: PromotionsService,
    private readonly customerService: CustomerService,
    private readonly auditLogService: AuditLogService,
  ) {
    this.adminEmail = (this.configService.get<string>('ADMIN_EMAIL') || 'admin@dsstextiles.in')
      .toLowerCase()
      .trim();
    this.jwtSecret = requireSecret('ADMIN_JWT_SECRET', this.configService.get<string>('ADMIN_JWT_SECRET'));

    // The bootstrap admin password must come from the environment. There is no built-in default.
    const envPass = (this.configService.get<string>('ADMIN_PASSWORD') || '').trim();
    if (!envPass || envPass === 'admin@db123' || envPass.length < 12) {
      if (isProduction()) {
        throw new Error(
          'ADMIN_PASSWORD must be set to a strong value (12+ characters, not the old default) in production.',
        );
      }
      this.logger.warn('ADMIN_PASSWORD is missing or weak; the bootstrap admin login is disabled.');
      this.adminPass = null;
    } else {
      this.adminPass = envPass;
    }
  }

  async onModuleInit() {
    await this.seedAdminToDatabase();
  }

  hashPassword(password: string): string {
    return hashPasswordSecure(password);
  }

  verifyPassword(password: string, storedHash: string): boolean {
    return verifyPasswordHash(password, storedHash);
  }

  generateJwt(admin: { id?: string; email: string; role: string; fullName?: string }): string {
    return signJwt(
      {
        sub: admin.id || 'admin',
        email: admin.email,
        role: admin.role,
        name: admin.fullName || 'Admin User',
        iat: Date.now(),
        exp: Date.now() + 12 * 60 * 60 * 1000, // 12 hours
      },
      this.jwtSecret,
    );
  }

  /**
   * Seed / upgrade primary superadmin record in Supabase PostgreSQL
   */
  private async seedAdminToDatabase() {
    if (!this.adminPass) return;
    if (this.supabaseService.isPgConnected()) {
      try {
        const existing = await this.supabaseService.query<any>(
          `SELECT * FROM admins WHERE email = $1 LIMIT 1`,
          [this.adminEmail.toLowerCase().trim()],
        );
        const passwordHash = this.hashPassword(this.adminPass);

        if (existing.rows.length === 0) {
          await this.supabaseService.query(
            `INSERT INTO admins (email, role, password_hash, full_name, is_active)
             VALUES ($1, 'super_admin', $2, 'Primary Superadmin', TRUE)`,
            [this.adminEmail.toLowerCase().trim(), passwordHash],
          );
          this.logger.log(`Created primary superadmin account in PostgreSQL: ${this.adminEmail}`);
        } else if (!existing.rows[0].password_hash) {
          await this.supabaseService.query(
            `UPDATE admins SET password_hash = $1, role = 'super_admin', updated_at = NOW() WHERE email = $2`,
            [passwordHash, this.adminEmail.toLowerCase().trim()],
          );
          this.logger.log(`Upgraded superadmin password hash in PostgreSQL: ${this.adminEmail}`);
        }
      } catch (err) {
        this.logger.warn(`Could not seed admin in PostgreSQL: ${err.message}`);
      }
    }
  }

  /**
   * Admin Authentication with cryptographic password verification & signed JWT
   */
  async login(dto: AdminLoginDto, ipAddress?: string) {
    const normalizedEmail = dto.email.toLowerCase().trim();
    let adminRecord: any = null;
    let recordExists = false;

    if (this.supabaseService.isPgConnected()) {
      try {
        const res = await this.supabaseService.query<any>(
          `SELECT * FROM admins WHERE email = $1 LIMIT 1`,
          [normalizedEmail],
        );
        if (res.rows.length > 0) {
          recordExists = true;
          if (res.rows[0].is_active !== false) {
            adminRecord = res.rows[0];
          }
        }
      } catch (err) {
        this.logger.warn(`Failed to query admin from PostgreSQL: ${err.message}`);
      }
    }

    let isValid = false;

    if (adminRecord && adminRecord.password_hash) {
      isValid = this.verifyPassword(dto.password, adminRecord.password_hash);
    } else if (
      // Bootstrap login from env only works while no database record exists for that email,
      // so a deactivated or re-passworded admin cannot fall back to the env password.
      !recordExists &&
      this.adminPass &&
      normalizedEmail === this.adminEmail &&
      safeEqual(dto.password, this.adminPass)
    ) {
      isValid = true;
    }

    if (!isValid) {
      await this.auditLogService.logAction({
        actorEmail: normalizedEmail,
        action: 'ADMIN_LOGIN_FAILED',
        entityType: 'admin_auth',
        details: { reason: 'Invalid credentials or inactive account' },
        ipAddress,
      });
      throw new UnauthorizedException('Invalid admin email or password.');
    }

    const role = adminRecord?.role || 'super_admin';
    const adminUser = {
      id: adminRecord?.id,
      email: normalizedEmail,
      role,
      fullName: adminRecord?.full_name || 'Admin User',
    };

    const token = this.generateJwt(adminUser);

    if (this.supabaseService.isPgConnected() && adminRecord?.id) {
      try {
        await this.supabaseService.query(
          `UPDATE admins SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1`,
          [adminRecord.id],
        );
      } catch (err) {
        this.logger.warn(`Failed to update last_login_at: ${err.message}`);
      }
    }

    await this.auditLogService.logAction({
      actorId: adminRecord?.id,
      actorEmail: normalizedEmail,
      actorRole: role,
      action: 'ADMIN_LOGIN_SUCCESS',
      entityType: 'admin_auth',
      details: { role },
      ipAddress,
    });

    return {
      success: true,
      token,
      admin: {
        id: adminRecord?.id,
        email: normalizedEmail,
        role,
        fullName: adminUser.fullName,
        brand: 'DSS Textiles',
      },
      message: 'Admin authentication successful.',
    };
  }

  /**
   * Orders Management
   */
  async getOrders(status?: string) {
    return this.ordersService.getAllOrders(status);
  }

  async assignCourier(orderNumber: string, courier: 'Shiprocket' | 'Delhivery') {
    return this.ordersService.assignCourier(orderNumber, courier);
  }

  async fulfillOrder(dto: {
    orderNumber: string;
    courier?: 'Shiprocket' | 'Delhivery';
    weightGrams?: number;
    length?: number;
    breadth?: number;
    height?: number;
    pickupDate?: string;
    pickupSlot?: string;
  }) {
    return this.ordersService.fulfillOrder(dto.orderNumber, dto);
  }

  async getAllShipments() {
    return this.ordersService.getAllShipments();
  }

  async getShipment(identifier: string) {
    return this.ordersService.getShipment(identifier);
  }

  async scheduleShipmentPickup(awbNumber: string, pickupDate: string, pickupSlot: string) {
    return this.ordersService.schedulePickup(awbNumber, pickupDate, pickupSlot);
  }

  async updateShipmentStatus(awbNumber: string, status: string) {
    return this.ordersService.updateShipmentStatus(awbNumber, status);
  }

  async getShippingLabel(awbNumber: string) {
    return this.ordersService.getShippingLabel(awbNumber);
  }

  async updateOrderStatus(orderNumber: string, status: any) {
    return this.ordersService.updateOrderStatus(orderNumber, status);
  }

  /**
   * CATEGORY MANAGEMENT
   */
  async getCategories(): Promise<CategoryItem[]> {
    return this.catalogService.getCategories();
  }

  async createCategory(dto: CreateCategoryDto): Promise<CategoryItem> {
    return this.catalogService.createCategory(dto);
  }

  async updateCategory(id: string, dto: UpdateCategoryDto): Promise<CategoryItem> {
    return this.catalogService.updateCategory(id, dto);
  }

  async deleteCategory(id: string) {
    return this.catalogService.deleteCategory(id);
  }

  /**
   * PRODUCT & INVENTORY MANAGEMENT
   */
  async getProducts(): Promise<ClothingProductItem[]> {
    return this.catalogService.getAllProductsRaw();
  }

  async createProduct(dto: CreateProductDto, actorEmail = 'admin'): Promise<ClothingProductItem> {
    return this.catalogService.createProduct(dto, actorEmail);
  }

  async updateProduct(id: string, dto: UpdateProductDto, actorEmail = 'admin'): Promise<ClothingProductItem> {
    return this.catalogService.updateProduct(id, dto, actorEmail);
  }

  async setProductStatus(id: string, status: 'published' | 'draft' | 'scheduled' | 'archived', actorEmail = 'admin') {
    return this.catalogService.setProductStatus(id, status, actorEmail);
  }

  async deleteProduct(id: string) {
    return this.catalogService.deleteProduct(id);
  }

  async updateInventory(productId: string, dto: UpdateInventoryDto) {
    const updated = await this.catalogService.updateProduct(productId, {
      ...(dto.price !== undefined ? { price: dto.price } : {}),
      ...(dto.originalPrice !== undefined ? { originalPrice: dto.originalPrice } : {}),
      ...(dto.inStock !== undefined ? { inStock: dto.inStock } : {}),
      ...(dto.stockQuantity !== undefined ? { stockQuantity: dto.stockQuantity } : {}),
    });

    return {
      success: true,
      product: updated,
    };
  }

  async getInventoryOverview() {
    return this.catalogService.getInventoryOverview();
  }

  async getInventoryHistory(limit = 50, page = 1) {
    return this.catalogService.getInventoryHistory(limit, page);
  }

  async adjustInventory(dto: StockAdjustmentDto, actorEmail = 'admin') {
    return this.catalogService.adjustInventory(dto, actorEmail);
  }

  /* ---------------- PROMOTIONS MANAGEMENT ---------------- */

  async getAllPromotions() {
    return this.promotionsService.getAllPromotions();
  }

  async createPromotion(dto: CreatePromotionDto) {
    return this.promotionsService.createPromotion(dto);
  }

  async updatePromotion(id: string, dto: UpdatePromotionDto) {
    return this.promotionsService.updatePromotion(id, dto);
  }

  async deletePromotion(id: string) {
    return this.promotionsService.deletePromotion(id);
  }

  async getPromotionRedemptions(id: string, limit = 50) {
    return this.promotionsService.getPromotionRedemptions(id, limit);
  }

  /**
   * Revenue Analysis & Analytics
   */
  async getAnalytics() {
    const allOrders = await this.ordersService.getAllOrders();

    const totalOrders = allOrders.length;
    let grossRevenue = 0;
    let refundedRevenue = 0;
    let cancelledRevenue = 0;
    let cancelledOrdersCount = 0;
    let paidOrdersCount = 0;
    let totalItemsSold = 0;

    const ordersByStatus: Record<string, number> = {
      created: 0,
      confirmed: 0,
      dispatched: 0,
      delivered: 0,
      cancelled: 0,
    };

    const paymentBreakdown = {
      razorpay: { count: 0, amount: 0 },
      cod: { count: 0, amount: 0 },
    };

    const courierBreakdown = {
      Shiprocket: 0,
      Delhivery: 0,
      unassigned: 0,
    };

    const productSalesMap = new Map<string, { title: string; units: number; revenue: number }>();

    for (const order of allOrders) {
      ordersByStatus[order.orderStatus] = (ordersByStatus[order.orderStatus] || 0) + 1;

      const isPaidOrDelivered =
        ['confirmed', 'dispatched', 'delivered'].includes(order.orderStatus) ||
        order.paymentStatus === 'paid';

      if (order.orderStatus === 'cancelled') {
        cancelledOrdersCount++;
        cancelledRevenue += order.totalAmount;
      }

      const refunded = Number(order.refundedAmount || 0);
      refundedRevenue += refunded;

      if (isPaidOrDelivered) {
        grossRevenue += order.totalAmount;
        paidOrdersCount++;

        if (order.paymentMethod === 'razorpay') {
          paymentBreakdown.razorpay.count += 1;
          paymentBreakdown.razorpay.amount += order.totalAmount;
        } else {
          paymentBreakdown.cod.count += 1;
          paymentBreakdown.cod.amount += order.totalAmount;
        }

        for (const item of order.items || []) {
          totalItemsSold += item.quantity || 1;
          const key = item.title || 'Product';
          const curr = productSalesMap.get(key) || { title: key, units: 0, revenue: 0 };
          curr.units += item.quantity || 1;
          curr.revenue += (item.price || 0) * (item.quantity || 1);
          productSalesMap.set(key, curr);
        }
      }

      if (order.courier === 'Shiprocket') {
        courierBreakdown.Shiprocket += 1;
      } else if (order.courier === 'Delhivery') {
        courierBreakdown.Delhivery += 1;
      } else {
        courierBreakdown.unassigned += 1;
      }
    }

    const netRevenue = Math.max(0, grossRevenue - refundedRevenue);
    const aov = paidOrdersCount > 0 ? Math.round(netRevenue / paidOrdersCount) : 0;
    const topProducts = Array.from(productSalesMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    // Customer, Return, Review metrics
    let totalCustomers = 0;
    let totalReturns = 0;
    let pendingReturns = 0;
    let totalReviews = 0;
    let pendingReviews = 0;
    let averageRating = 0;

    if (this.supabaseService.isPgConnected()) {
      try {
        const custRes = await this.supabaseService.query<any>('SELECT COUNT(*) as count FROM customers');
        totalCustomers = Number(custRes.rows[0]?.count || 0);
      } catch (e) {
        this.logger.warn(`Failed to count customers: ${e.message}`);
      }

      try {
        const retRes = await this.supabaseService.query<any>(
          `SELECT 
            COUNT(*) as total, 
            COUNT(*) FILTER (WHERE status = 'requested') as pending 
           FROM order_return_requests`,
        );
        totalReturns = Number(retRes.rows[0]?.total || 0);
        pendingReturns = Number(retRes.rows[0]?.pending || 0);
      } catch (e) {
        this.logger.warn(`Failed to count returns: ${e.message}`);
      }

      try {
        const revRes = await this.supabaseService.query<any>(
          `SELECT 
            COUNT(*) as total, 
            COUNT(*) FILTER (WHERE status = 'pending') as pending,
            COALESCE(AVG(rating), 0) as avg_rating 
           FROM product_reviews`,
        );
        totalReviews = Number(revRes.rows[0]?.total || 0);
        pendingReviews = Number(revRes.rows[0]?.pending || 0);
        averageRating = Math.round(Number(revRes.rows[0]?.avg_rating || 0) * 10) / 10;
      } catch (e) {
        this.logger.warn(`Failed to count reviews: ${e.message}`);
      }
    }

    // Catalog & Variant Inventory Health
    const products = await this.catalogService.getAllProductsRaw();
    const totalProducts = products.length;
    
    // Authoritative variant inventory calculations directly from PostgreSQL
    const invOverview = await this.catalogService.getInventoryOverview();
    const totalVariants = invOverview.totalVariants || 0;
    const lowStockCount = invOverview.lowStockCount || 0;
    const outOfStockCount = invOverview.outOfStockCount || 0;
    const lowStockItems = (invOverview.variants || [])
      .filter((v: any) => v.stockQuantity > 0 && v.stockQuantity <= (v.lowStockThreshold || 5))
      .slice(0, 15);

    return {
      overview: {
        netRevenue,
        grossRevenue,
        refundedRevenue,
        cancelledRevenue,
        totalRevenue: netRevenue, // backwards compatible
        totalOrders,
        paidOrdersCount,
        cancelledOrdersCount,
        averageOrderValue: aov,
        totalItemsSold,
        pendingCourierAllocations: courierBreakdown.unassigned,
        totalCustomers,
        totalReturns,
        pendingReturns,
        totalReviews,
        pendingReviews,
        averageRating,
        inventoryHealth: {
          totalProducts,
          totalVariants,
          outOfStockCount,
          lowStockCount,
          lowStockItems,
        },
      },
      ordersByStatus,
      paymentBreakdown,
      courierBreakdown,
      topProducts,
      recentOrders: allOrders.slice(0, 10),
    };
  }

  /* ---------------- IMAGE / ASSET UPLOAD ---------------- */

  private static readonly IMAGE_TYPES: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/avif': 'avif',
    'image/gif': 'gif',
  };

  /** Only the configured product and banner buckets may be written to. */
  private resolveBucket(bucket?: string): string {
    const allowed = [
      this.configService.get<string>('SUPABASE_STORAGE_BUCKET') || 'products',
      this.configService.get<string>('SUPABASE_BANNER_BUCKET') || 'banners',
    ];
    const requested = (bucket || allowed[0]).trim();
    if (!allowed.includes(requested)) {
      throw new BadRequestException(`Uploads are only allowed to: ${allowed.join(', ')}.`);
    }
    return requested;
  }

  /** Checks the file's real signature (magic bytes), not the client-supplied name or MIME type. */
  private detectImageType(buffer: Buffer): string | null {
    if (!buffer || buffer.length < 12) return null;
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
    if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
    if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
    if (buffer.subarray(0, 6).toString('ascii').startsWith('GIF8')) return 'image/gif';
    if (buffer.subarray(4, 12).toString('ascii').startsWith('ftypavi')) return 'image/avif';
    return null;
  }

  /**
   * Stores one image, plus its optional thumbnail next to it as `<name>-thumb.webp`.
   * The admin resizes photos in the browser (max 1600px WebP + 600px thumbnail) before upload;
   * the storefront requests the -thumb sibling for cards and falls back to the full image.
   */
  private async storeImage(file: Express.Multer.File, bucket: string, thumb?: Express.Multer.File) {
    const mime = this.detectImageType(file?.buffer);
    if (!mime) {
      throw new BadRequestException('Only JPEG, PNG, WebP, AVIF or GIF images can be uploaded.');
    }
    const extension = AdminService.IMAGE_TYPES[mime];
    const base = `dss_${Date.now()}_${randomBytes(6).toString('hex')}`;
    const result = await this.supabaseService.uploadImage(bucket, `${base}.${extension}`, file.buffer, mime);

    let thumbUrl: string | null = null;
    // Thumbnails are only kept for WebP mains, matching the storefront's thumbUrl() convention.
    if (thumb && extension === 'webp' && this.detectImageType(thumb.buffer) === 'image/webp') {
      try {
        const t = await this.supabaseService.uploadImage(bucket, `${base}-thumb.webp`, thumb.buffer, 'image/webp');
        thumbUrl = t.publicUrl;
      } catch (err) {
        this.logger.warn(`Thumbnail upload failed for ${base}: ${err.message}`);
      }
    }
    return { ...result, thumbUrl };
  }

  async uploadImage(file: Express.Multer.File, bucket?: string, thumb?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No image file uploaded.');
    }
    const targetBucket = this.resolveBucket(bucket);
    const result = await this.storeImage(file, targetBucket, thumb);
    return {
      success: true,
      url: result.publicUrl,
      thumbUrl: result.thumbUrl,
      path: result.path,
      bucket: targetBucket,
    };
  }

  /** `thumbs[i]` (optional) is the thumbnail for `files[i]`. */
  async uploadMultipleImages(files: Express.Multer.File[], bucket?: string, thumbs: Express.Multer.File[] = []) {
    if (!files || files.length === 0) {
      throw new BadRequestException('No image files uploaded.');
    }
    const targetBucket = this.resolveBucket(bucket);
    const urls: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const result = await this.storeImage(files[i], targetBucket, thumbs[i]);
      if (result?.publicUrl) {
        urls.push(result.publicUrl);
      }
    }
    return {
      success: true,
      urls,
      count: urls.length,
      bucket: targetBucket,
    };
  }

  /* ---------------- CUSTOMER ACCOUNTS & RETENTION ---------------- */

  async getAllCustomers() {
    const list = await this.customerService.adminGetAllCustomers();
    if (list && list.length > 0) {
      return list;
    }

    // Fallback: extract directly from orders memory store
    const allOrders = await this.ordersService.getAllOrders();
    const customerMap = new Map<string, any>();

    for (const order of allOrders) {
      const addr = order.shippingAddress || {};
      const phone = addr.phone || '';
      const email = addr.email || '';
      const key = phone || email || order.orderNumber;
      if (!key) continue;

      if (!customerMap.has(key)) {
        customerMap.set(key, {
          id: key,
          phone: phone,
          email: email,
          full_name: addr.fullName || 'Customer',
          city: addr.city || '',
          state: addr.state || '',
          order_count: 0,
          total_spent: 0,
          first_order_date: order.createdAt,
          last_order_date: order.createdAt,
          latest_order_number: order.orderNumber,
        });
      }

      const entry = customerMap.get(key);
      entry.order_count += 1;
      entry.total_spent += Number(order.totalAmount || 0);
      if (new Date(order.createdAt) > new Date(entry.last_order_date)) {
        entry.last_order_date = order.createdAt;
        entry.latest_order_number = order.orderNumber;
      }
      if (new Date(order.createdAt) < new Date(entry.first_order_date)) {
        entry.first_order_date = order.createdAt;
      }
    }

    return Array.from(customerMap.values()).sort(
      (a, b) => new Date(b.last_order_date).getTime() - new Date(a.last_order_date).getTime(),
    );
  }

  async getAllReturns() {
    return this.customerService.adminGetAllReturns();
  }

  async updateReturnStatus(id: string, status: string, notes?: string) {
    return this.customerService.adminUpdateReturnStatus(id, status, notes);
  }

  async getAllReviews() {
    return this.customerService.adminGetAllReviews();
  }

  async updateReviewStatus(id: string, status: string) {
    return this.customerService.adminUpdateReviewStatus(id, status);
  }

  async deleteReview(id: string) {
    return this.customerService.adminDeleteReview(id);
  }

  /* ---------------- RBAC ADMIN USERS & AUDIT LOGS ---------------- */

  async getAdminUsers() {
    if (this.supabaseService.isPgConnected()) {
      try {
        const res = await this.supabaseService.query<any>(
          `SELECT id, email, role, full_name as "fullName", is_active as "isActive",
                  last_login_at as "lastLoginAt", created_at as "createdAt"
           FROM admins
           ORDER BY created_at ASC`,
        );
        return res.rows;
      } catch (err) {
        this.logger.warn(`Failed to fetch admin users from PostgreSQL: ${err.message}`);
      }
    }
    return [
      {
        id: 'primary-superadmin',
        email: this.adminEmail,
        role: 'super_admin',
        fullName: 'Primary Superadmin',
        isActive: true,
        createdAt: new Date().toISOString(),
      },
    ];
  }

  async createAdminUser(dto: CreateAdminUserDto, actor?: any) {
    const normalizedEmail = dto.email.toLowerCase().trim();

    if (this.supabaseService.isPgConnected()) {
      const existing = await this.supabaseService.query<any>(
        `SELECT id FROM admins WHERE email = $1 LIMIT 1`,
        [normalizedEmail],
      );
      if (existing.rows.length > 0) {
        throw new ConflictException(`Admin account with email "${normalizedEmail}" already exists.`);
      }

      const passwordHash = this.hashPassword(dto.password);
      const res = await this.supabaseService.query<any>(
        `INSERT INTO admins (email, password_hash, full_name, role, is_active)
         VALUES ($1, $2, $3, $4, TRUE)
         RETURNING id, email, role, full_name as "fullName", is_active as "isActive", created_at as "createdAt"`,
        [normalizedEmail, passwordHash, dto.fullName || 'Admin User', dto.role],
      );

      const created = res.rows[0];

      await this.auditLogService.logAction({
        actorId: actor?.id,
        actorEmail: actor?.email || 'system',
        actorRole: actor?.role || 'super_admin',
        action: 'ADMIN_USER_CREATED',
        entityType: 'admin_user',
        entityId: created.id,
        details: { email: created.email, role: created.role },
      });

      return created;
    }

    throw new BadRequestException('Database connection required to manage admin users.');
  }

  async updateAdminUser(id: string, dto: UpdateAdminUserDto, actor?: any) {
    if (this.supabaseService.isPgConnected()) {
      const updates: string[] = [];
      const params: any[] = [];
      let pIdx = 1;

      if (dto.fullName !== undefined) {
        updates.push(`full_name = $${pIdx++}`);
        params.push(dto.fullName);
      }
      if (dto.role !== undefined) {
        updates.push(`role = $${pIdx++}`);
        params.push(dto.role);
      }
      if (dto.isActive !== undefined) {
        updates.push(`is_active = $${pIdx++}`);
        params.push(dto.isActive);
      }
      if (dto.password) {
        updates.push(`password_hash = $${pIdx++}`);
        params.push(this.hashPassword(dto.password));
      }

      if (updates.length === 0) {
        throw new BadRequestException('No fields provided to update.');
      }

      updates.push(`updated_at = NOW()`);
      params.push(id);

      const res = await this.supabaseService.query<any>(
        `UPDATE admins SET ${updates.join(', ')} WHERE id = $${pIdx}
         RETURNING id, email, role, full_name as "fullName", is_active as "isActive", updated_at as "updatedAt"`,
        params,
      );

      if (res.rows.length === 0) {
        throw new NotFoundException(`Admin user with id "${id}" not found.`);
      }

      const updated = res.rows[0];

      await this.auditLogService.logAction({
        actorId: actor?.id,
        actorEmail: actor?.email || 'system',
        actorRole: actor?.role || 'super_admin',
        action: 'ADMIN_USER_UPDATED',
        entityType: 'admin_user',
        entityId: updated.id,
        details: { fields: Object.keys(dto) },
      });

      return updated;
    }

    throw new BadRequestException('Database connection required to manage admin users.');
  }

  async getAuditLogs(filter: { limit?: number; offset?: number; actorEmail?: string; entityType?: string; action?: string }) {
    return this.auditLogService.getLogs(filter);
  }
}
