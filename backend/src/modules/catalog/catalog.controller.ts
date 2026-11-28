import { Controller, Get, Header, Param, Query, NotFoundException } from '@nestjs/common';
import { CatalogService } from './catalog.service';
import { GetProductsQueryDto, SearchProductsQueryDto } from './dto/get-products.dto';

// Public, non-personalised catalog reads: let browsers reuse responses briefly and
// serve a stale copy while revalidating, so repeat navigations skip the network.
const PUBLIC_CATALOG_CACHE = 'public, max-age=60, stale-while-revalidate=300';

@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get('products')
  @Header('Cache-Control', PUBLIC_CATALOG_CACHE)
  async getProducts(@Query() query: GetProductsQueryDto) {
    return this.catalogService.getProducts(query);
  }

  @Get('search/suggestions')
  @Header('Cache-Control', PUBLIC_CATALOG_CACHE)
  async getSearchSuggestions(@Query('q') q?: string) {
    return this.catalogService.getSearchSuggestions(q);
  }

  @Get('search')
  @Header('Cache-Control', PUBLIC_CATALOG_CACHE)
  async searchProducts(@Query() query: SearchProductsQueryDto) {
    return this.catalogService.searchProducts(query);
  }

  @Get('featured')
  @Header('Cache-Control', PUBLIC_CATALOG_CACHE)
  async getFeatured() {
    return this.catalogService.getFeatured();
  }

  @Get('categories')
  @Header('Cache-Control', PUBLIC_CATALOG_CACHE)
  async getCategories() {
    return this.catalogService.getCategories();
  }

  @Get('collections')
  @Header('Cache-Control', PUBLIC_CATALOG_CACHE)
  async getCollections() {
    return this.catalogService.getCategories();
  }

  @Get('products/:handle')
  @Header('Cache-Control', PUBLIC_CATALOG_CACHE)
  async getProductByHandle(@Param('handle') handle: string) {
    const product = await this.catalogService.getProductByHandle(handle);
    if (!product) {
      throw new NotFoundException(`Product with handle "${handle}" not found.`);
    }
    return product;
  }
}
