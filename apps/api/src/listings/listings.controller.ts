import {
  Controller, Get, Post, Put, Delete, Body, Param, Query,
  UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsNumber, IsString, IsOptional, Min, Max, IsInt } from 'class-validator';
import { Type } from 'class-transformer';
import { ListingsService } from './listings.service';
import { JwtAuthGuard } from '../common/guards/auth.guard';
import { CurrentUser, Public } from '../common/decorators/auth.decorators';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';
import { User } from '@prisma/client';
import { ItemRarity } from '@sandmarket/types';

class CreateListingDto {
  @IsString() itemId!: string;
  @IsInt() @Min(100) @Max(10000000) priceUsd!: number;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsInt() @Min(1) @Max(90) expiresInDays?: number;
}

class UpdatePriceDto {
  @IsInt() @Min(100) @Max(10000000) priceUsd!: number;
}

class SearchListingsDto extends PaginationDto {
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() rarity?: ItemRarity;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) minPrice?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) maxPrice?: number;
  @IsOptional() sortBy?: 'newest' | 'price_asc' | 'price_desc' | 'popular';
  @IsOptional() @IsString() sellerId?: string;
  @IsOptional() @IsString() collectionId?: string;
}

@ApiTags('listings')
@Controller({ path: 'listings', version: '1' })
export class ListingsController {
  constructor(private readonly listingsService: ListingsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Search/browse listings' })
  async search(@Query() params: SearchListingsDto) {
    const { listings, total } = await this.listingsService.searchListings(params);
    return paginate(listings, total, params.page!, params.limit!);
  }

  @Public()
  @Get('featured')
  @ApiOperation({ summary: 'Get featured listings' })
  async getFeatured() {
    return this.listingsService.getFeaturedListings();
  }

  @Public()
  @Get('recently-sold')
  @ApiOperation({ summary: 'Get recently sold items' })
  async getRecentlySold() {
    return this.listingsService.getRecentlySold();
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get listing detail' })
  async getListing(@Param('id') id: string) {
    return this.listingsService.getListingById(id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new listing' })
  async createListing(@CurrentUser() user: User, @Body() dto: CreateListingDto) {
    return this.listingsService.createListing(user.id, dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Put(':id/price')
  @ApiOperation({ summary: 'Update listing price' })
  async updatePrice(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: UpdatePriceDto,
  ) {
    return this.listingsService.updateListingPrice(id, user.id, dto.priceUsd);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Cancel a listing' })
  async cancelListing(@CurrentUser() user: User, @Param('id') id: string) {
    await this.listingsService.cancelListing(id, user.id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('my/active')
  @ApiOperation({ summary: 'Get my active listings' })
  async getMyListings(@CurrentUser() user: User, @Query() pagination: PaginationDto) {
    const { listings, total } = await this.listingsService.getSellerListings(
      user.id, pagination.page, pagination.limit,
    );
    return paginate(listings, total, pagination.page!, pagination.limit!);
  }
}
