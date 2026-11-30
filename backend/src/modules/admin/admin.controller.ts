import {
  ArgumentsHost,
  Body,
  Catch,
  Controller,
  Delete,
  ExceptionFilter,
  Get,
  Param,
  Patch,
  PayloadTooLargeException,
  Post,
  Put,
  Query,
  Req,
  UploadedFiles,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { AdminService } from './admin.service';
import { AdminLoginDto } from './dto/admin-login.dto';
import {
  AssignCourierDto,
  FulfillOrderDto,
  SchedulePickupDto,
  UpdateOrderStatusDto,
  UpdateShipmentStatusDto,
} from './dto/assign-courier.dto';
import { UpdateInventoryDto } from './dto/update-inventory.dto';
import { CreateCategoryDto, UpdateCategoryDto } from '../catalog/dto/category.dto';
import { CreateProductDto, UpdateProductDto, StockAdjustmentDto, UpdateProductStatusDto } from '../catalog/dto/product.dto';
import { CreatePromotionDto, UpdatePromotionDto } from '../promotions/dto/promotion.dto';
import { CreateAdminUserDto, UpdateAdminUserDto } from './dto/admin-user.dto';
import { AdminAuthGuard } from './admin-auth.guard';
import { RolesGuard } from './roles.guard';
import { Roles } from './decorators/roles.decorator';
import { clientIp } from '../../common/security/security.util';

const MAX_IMAGE_MB = 5;
// 10 images per request, each with an optional thumbnail.
const IMAGE_UPLOAD_LIMITS = { limits: { fileSize: MAX_IMAGE_MB * 1024 * 1024, files: 20 } };

/** Turns Multer's bare "File too large" into a message the admin can act on. */
@Catch(PayloadTooLargeException)
class ImageTooLargeFilter implements ExceptionFilter {
  catch(_exception: PayloadTooLargeException, host: ArgumentsHost) {
    host.switchToHttp().getResponse().status(413).json({
      statusCode: 413,
      error: 'Payload Too Large',
      message: `This image is larger than ${MAX_IMAGE_MB} MB. Please choose a smaller photo or export it at a lower resolution.`,
    });
  }
}

@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Post('login')
  async login(@Body() dto: AdminLoginDto, @Req() req: any) {
    return this.adminService.login(dto, clientIp(req));
  }

  /* ---------------- ASSET UPLOADS (SUPABASE STORAGE) ---------------- */

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'catalog_manager', 'marketing_manager')
  @Post('upload')
  @UseFilters(ImageTooLargeFilter)
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'file', maxCount: 1 },
        { name: 'thumb', maxCount: 1 },
      ],
      IMAGE_UPLOAD_LIMITS,
    ),
  )
  async uploadImage(
    @UploadedFiles() files: { file?: Express.Multer.File[]; thumb?: Express.Multer.File[] },
    @Body('bucket') bucket?: string,
  ) {
    return this.adminService.uploadImage(files?.file?.[0] as Express.Multer.File, bucket, files?.thumb?.[0]);
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'catalog_manager', 'marketing_manager')
  @Post('upload-multiple')
  @UseFilters(ImageTooLargeFilter)
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'files', maxCount: 10 },
        { name: 'thumbs', maxCount: 10 },
      ],
      IMAGE_UPLOAD_LIMITS,
    ),
  )
  async uploadMultipleImages(
    @UploadedFiles() files: { files?: Express.Multer.File[]; thumbs?: Express.Multer.File[] },
    @Body('bucket') bucket?: string,
  ) {
    return this.adminService.uploadMultipleImages(files?.files || [], bucket, files?.thumbs || []);
  }

  /* ---------------- CATEGORIES CRUD ---------------- */

  @UseGuards(AdminAuthGuard)
  @Get('categories')
  async getCategories() {
    return this.adminService.getCategories();
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'catalog_manager')
  @Post('categories')
  async createCategory(@Body() dto: CreateCategoryDto) {
    return this.adminService.createCategory(dto);
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'catalog_manager')
  @Put('categories/:id')
  async updateCategory(
    @Param('id') id: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.adminService.updateCategory(id, dto);
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'catalog_manager')
  @Delete('categories/:id')
  async deleteCategory(@Param('id') id: string) {
    return this.adminService.deleteCategory(id);
  }

  /* ---------------- PRODUCTS CRUD ---------------- */

  @UseGuards(AdminAuthGuard)
  @Get('products')
  async getProducts() {
    return this.adminService.getProducts();
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'catalog_manager')
  @Post('products')
  async createProduct(@Body() dto: CreateProductDto, @Req() req: any) {
    const actorEmail = req.admin?.email || 'admin@dsstextiles.in';
    return this.adminService.createProduct(dto, actorEmail);
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'catalog_manager')
  @Put('products/:id')
  async updateProduct(
    @Param('id') id: string,
    @Body() dto: UpdateProductDto,
    @Req() req: any,
  ) {
    const actorEmail = req.admin?.email || 'admin@dsstextiles.in';
    return this.adminService.updateProduct(id, dto, actorEmail);
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'catalog_manager')
  @Patch('products/:id/status')
  async updateProductStatus(
    @Param('id') id: string,
    @Body() dto: UpdateProductStatusDto,
    @Req() req: any,
  ) {
    const actorEmail = req.admin?.email || 'admin@dsstextiles.in';
    return this.adminService.setProductStatus(id, dto.status, actorEmail);
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'catalog_manager')
  @Delete('products/:id')
  async deleteProduct(@Param('id') id: string) {
    return this.adminService.deleteProduct(id);
  }

  /* ---------------- INVENTORY MANAGEMENT ---------------- */

  @UseGuards(AdminAuthGuard)
  @Get('inventory')
  async getInventory() {
    return this.adminService.getInventoryOverview();
  }

  @UseGuards(AdminAuthGuard)
  @Get('inventory/overview')
  async getInventoryOverview() {
    return this.adminService.getInventoryOverview();
  }

  @UseGuards(AdminAuthGuard)
  @Get('inventory/history')
  async getInventoryHistory(
    @Query('limit') limit?: number,
    @Query('page') page?: number,
  ) {
    return this.adminService.getInventoryHistory(Number(limit) || 50, Number(page) || 1);
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'catalog_manager', 'operations_manager')
  @Post('inventory/adjust')
  async adjustInventory(
    @Body() dto: StockAdjustmentDto,
    @Req() req: any,
  ) {
    const actorEmail = req.admin?.email || 'admin@dsstextiles.com';
    return this.adminService.adjustInventory(dto, actorEmail);
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'catalog_manager', 'operations_manager')
  @Patch('inventory/:productId')
  async updateInventory(
    @Param('productId') productId: string,
    @Body() dto: UpdateInventoryDto,
  ) {
    return this.adminService.updateInventory(productId, dto);
  }

  /* ---------------- ORDERS ---------------- */

  @UseGuards(AdminAuthGuard)
  @Get('orders')
  async getOrders(@Query('status') status?: string) {
    return this.adminService.getOrders(status);
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'operations_manager')
  @Patch('orders/:orderNumber/assign-courier')
  async assignCourier(
    @Param('orderNumber') orderNumber: string,
    @Body() dto: AssignCourierDto,
  ) {
    return this.adminService.assignCourier(orderNumber, dto.courier);
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'operations_manager')
  @Patch('orders/:orderNumber/status')
  async updateOrderStatus(
    @Param('orderNumber') orderNumber: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.adminService.updateOrderStatus(orderNumber, dto.status);
  }

  /* ---------------- SHIPPING & FULFILLMENT ---------------- */

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'operations_manager')
  @Post('shipments/fulfill')
  async fulfillOrder(@Body() dto: FulfillOrderDto) {
    return this.adminService.fulfillOrder(dto);
  }

  @UseGuards(AdminAuthGuard)
  @Get('shipments')
  async getAllShipments() {
    return this.adminService.getAllShipments();
  }

  @UseGuards(AdminAuthGuard)
  @Get('shipments/:identifier')
  async getShipment(@Param('identifier') identifier: string) {
    return this.adminService.getShipment(identifier);
  }

  @UseGuards(AdminAuthGuard)
  @Get('shipments/:awb/label')
  async getShippingLabel(@Param('awb') awb: string) {
    return this.adminService.getShippingLabel(awb);
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'operations_manager')
  @Post('shipments/:awb/pickup')
  async schedulePickup(
    @Param('awb') awb: string,
    @Body() dto: SchedulePickupDto,
  ) {
    return this.adminService.scheduleShipmentPickup(awb, dto.pickupDate, dto.pickupSlot);
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'operations_manager')
  @Patch('shipments/:awb/status')
  async updateShipmentStatus(
    @Param('awb') awb: string,
    @Body() dto: UpdateShipmentStatusDto,
  ) {
    return this.adminService.updateShipmentStatus(awb, dto.status);
  }

  /* ---------------- PROMOTIONS MANAGEMENT ---------------- */

  @UseGuards(AdminAuthGuard)
  @Get('promotions')
  async getAllPromotions() {
    return this.adminService.getAllPromotions();
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'marketing_manager')
  @Post('promotions')
  async createPromotion(@Body() dto: CreatePromotionDto) {
    return this.adminService.createPromotion(dto);
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'marketing_manager')
  @Put('promotions/:id')
  async updatePromotion(
    @Param('id') id: string,
    @Body() dto: UpdatePromotionDto,
  ) {
    return this.adminService.updatePromotion(id, dto);
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'marketing_manager')
  @Delete('promotions/:id')
  async deletePromotion(@Param('id') id: string) {
    return this.adminService.deletePromotion(id);
  }

  @UseGuards(AdminAuthGuard)
  @Get('promotions/:id/redemptions')
  async getPromotionRedemptions(
    @Param('id') id: string,
    @Query('limit') limit?: number,
  ) {
    return this.adminService.getPromotionRedemptions(id, Number(limit) || 50);
  }

  /* ---------------- CUSTOMER MANAGEMENT & RETENTION ---------------- */

  @UseGuards(AdminAuthGuard)
  @Get('customers')
  async getAllCustomers() {
    return this.adminService.getAllCustomers();
  }

  @UseGuards(AdminAuthGuard)
  @Get('returns')
  async getAllReturns() {
    return this.adminService.getAllReturns();
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'support_agent', 'operations_manager')
  @Patch('returns/:id/status')
  async updateReturnStatus(
    @Param('id') id: string,
    @Body('status') status: string,
    @Body('notes') notes?: string,
  ) {
    return this.adminService.updateReturnStatus(id, status, notes);
  }

  @UseGuards(AdminAuthGuard)
  @Get('reviews')
  async getAllReviews() {
    return this.adminService.getAllReviews();
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'support_agent', 'catalog_manager')
  @Patch('reviews/:id/status')
  async updateReviewStatus(
    @Param('id') id: string,
    @Body('status') status: string,
  ) {
    return this.adminService.updateReviewStatus(id, status);
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin', 'catalog_manager')
  @Delete('reviews/:id')
  async deleteReview(@Param('id') id: string) {
    return this.adminService.deleteReview(id);
  }

  /* ---------------- ANALYTICS ---------------- */

  @UseGuards(AdminAuthGuard)
  @Get('analytics')
  async getAnalytics() {
    return this.adminService.getAnalytics();
  }

  /* ---------------- RBAC ADMIN USERS (SUPERADMIN ONLY) ---------------- */

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin')
  @Get('users')
  async getAdminUsers() {
    return this.adminService.getAdminUsers();
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin')
  @Post('users')
  async createAdminUser(@Body() dto: CreateAdminUserDto, @Req() req: any) {
    return this.adminService.createAdminUser(dto, req.admin);
  }

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin')
  @Put('users/:id')
  async updateAdminUser(
    @Param('id') id: string,
    @Body() dto: UpdateAdminUserDto,
    @Req() req: any,
  ) {
    return this.adminService.updateAdminUser(id, dto, req.admin);
  }

  /* ---------------- AUDIT LOGS TRAIL ---------------- */

  @UseGuards(AdminAuthGuard, RolesGuard)
  @Roles('super_admin')
  @Get('audit-logs')
  async getAuditLogs(
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
    @Query('actorEmail') actorEmail?: string,
    @Query('entityType') entityType?: string,
    @Query('action') action?: string,
  ) {
    return this.adminService.getAuditLogs({
      limit: Number(limit) || 50,
      offset: Number(offset) || 0,
      actorEmail,
      entityType,
      action,
    });
  }
}
