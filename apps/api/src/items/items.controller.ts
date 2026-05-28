import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { ItemsService } from './items.service';
import { Public } from '../common/decorators/auth.decorators';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';

class ItemSearchDto extends PaginationDto {
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsString() category?: string;
}

@ApiTags('items')
@Controller({ path: 'items', version: '1' })
export class ItemsController {
  constructor(private readonly itemsService: ItemsService) {}

  @Public() @Get()
  async search(@Query() params: ItemSearchDto) {
    const { items, total } = await this.itemsService.searchItems(params.q, params.category, params.page, params.limit);
    return paginate(items, total, params.page!, params.limit!);
  }

  @Public() @Get('collections')
  async getCollections() { return this.itemsService.getCollections(); }

  @Public() @Get('categories')
  async getCategories() { return this.itemsService.getCategories(); }

  @Public() @Get(':id')
  async getItem(@Param('id') id: string) { return this.itemsService.getItem(id); }

  @Public() @Get(':id/price-history')
  async getPriceHistory(@Param('id') id: string, @Query('days') days?: number) {
    return this.itemsService.getItemPriceHistory(id, days);
  }

  @Public() @Get(':id/market-stats')
  async getMarketStats(@Param('id') id: string) { return this.itemsService.getMarketStats(id); }
}
