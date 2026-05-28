import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WalletService } from '../wallet/wallet.service';
import { AppError, ErrorCode, ListingStatus as ListingStatusType } from '@sandmarket/types';
import { ListingStatus, ItemRarity } from '@prisma/client';
import { addDays } from 'date-fns';

export interface CreateListingDto {
  itemId: string;
  priceUsd: number; // cents
  description?: string;
  expiresInDays?: number;
}

export interface ListingSearchParams {
  q?: string;
  category?: string;
  rarity?: ItemRarity;
  minPrice?: number;
  maxPrice?: number;
  sortBy?: 'newest' | 'price_asc' | 'price_desc' | 'popular';
  sellerId?: string;
  collectionId?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class ListingsService {
  private readonly logger = new Logger(ListingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly walletService: WalletService,
  ) {}

  async createListing(sellerId: string, dto: CreateListingDto) {
    // Validate price bounds
    const minPrice = parseInt(process.env.MIN_LISTING_PRICE_CENTS || '100');
    const maxPrice = parseInt(process.env.MAX_LISTING_PRICE_CENTS || '10000000');
    if (dto.priceUsd < minPrice || dto.priceUsd > maxPrice) {
      throw new AppError(ErrorCode.INVALID_INPUT, `Price must be between $${minPrice/100} and $${maxPrice/100}.`, 400);
    }

    // Verify item exists and seller owns it
    const item = await this.prisma.item.findUnique({ where: { id: dto.itemId } });
    if (!item) throw new AppError(ErrorCode.ITEM_NOT_FOUND, 'Item not found.', 404);
    if (!item.marketEnabled) throw new AppError(ErrorCode.FEATURE_DISABLED, 'Item is not market-enabled.', 400);

    // Check for existing active listing of same item by same seller
    const existingListing = await this.prisma.listing.findFirst({
      where: {
        sellerId,
        itemId: dto.itemId,
        status: { in: [ListingStatus.ACTIVE, ListingStatus.DRAFT, ListingStatus.RESERVED] },
      },
    });
    if (existingListing) {
      throw new AppError(ErrorCode.ITEM_ALREADY_LISTED, 'You already have an active listing for this item.', 409);
    }

    const { platformFee, sellerProceeds, platformFeeRate } = this.walletService.calculateFee(dto.priceUsd);
    const expiresAt = dto.expiresInDays ? addDays(new Date(), dto.expiresInDays) : null;

    const listing = await this.prisma.$transaction(async (tx) => {
      const newListing = await tx.listing.create({
        data: {
          sellerId,
          itemId: dto.itemId,
          priceUsd: dto.priceUsd,
          platformFeeRate,
          platformFee,
          sellerProceeds,
          description: dto.description,
          expiresAt,
          status: ListingStatus.ACTIVE,
        },
        include: { item: true, seller: { select: { id: true, username: true, avatarUrl: true } } },
      });
      await tx.listingEvent.create({
        data: { listingId: newListing.id, type: 'created', actorId: sellerId },
      });
      return newListing;
    });

    this.logger.log(`Listing created: ${listing.id} by ${sellerId} for item ${dto.itemId} at ${dto.priceUsd}¢`);
    return listing;
  }

  async cancelListing(listingId: string, userId: string, isAdmin = false) {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId } });
    if (!listing) throw new AppError(ErrorCode.LISTING_NOT_FOUND, 'Listing not found.', 404);

    if (!isAdmin && listing.sellerId !== userId) {
      throw new AppError(ErrorCode.FORBIDDEN, 'Cannot cancel another user\'s listing.', 403);
    }
    if (listing.status === ListingStatus.SOLD) {
      throw new AppError(ErrorCode.LISTING_ALREADY_SOLD, 'Cannot cancel a sold listing.', 409);
    }
    if (listing.status === ListingStatus.RESERVED) {
      throw new AppError(ErrorCode.CONCURRENCY_CONFLICT, 'Listing is currently reserved in an active order. Cancel the order first.', 409);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.listing.update({
        where: { id: listingId },
        data: { status: ListingStatus.CANCELLED, cancelledAt: new Date() },
      });
      await tx.listingEvent.create({
        data: { listingId, type: 'cancelled', actorId: userId },
      });
    });
  }

  async updateListingPrice(listingId: string, userId: string, newPriceUsd: number) {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId } });
    if (!listing) throw new AppError(ErrorCode.LISTING_NOT_FOUND, 'Listing not found.', 404);
    if (listing.sellerId !== userId) throw new AppError(ErrorCode.FORBIDDEN, 'Not your listing.', 403);
    if (listing.status !== ListingStatus.ACTIVE) throw new AppError(ErrorCode.LISTING_NOT_ACTIVE, 'Only active listings can be repriced.', 409);

    const { platformFee, sellerProceeds } = this.walletService.calculateFee(newPriceUsd);
    return this.prisma.listing.update({
      where: { id: listingId },
      data: { priceUsd: newPriceUsd, platformFee, sellerProceeds },
      include: { item: true },
    });
  }

  async searchListings(params: ListingSearchParams) {
    const { q, category, rarity, minPrice, maxPrice, sortBy = 'newest', sellerId, collectionId, page = 1, limit = 24 } = params;

    const where: any = { status: ListingStatus.ACTIVE };
    if (q) where.item = { name: { contains: q, mode: 'insensitive' } };
    if (category) where.item = { ...where.item, category: { slug: category } };
    if (rarity) where.item = { ...where.item, rarity };
    if (minPrice !== undefined) where.priceUsd = { ...where.priceUsd, gte: minPrice };
    if (maxPrice !== undefined) where.priceUsd = { ...where.priceUsd, lte: maxPrice };
    if (sellerId) where.sellerId = sellerId;
    if (collectionId) where.item = { ...where.item, collectionId };

    const orderBy: any =
      sortBy === 'price_asc' ? { priceUsd: 'asc' }
      : sortBy === 'price_desc' ? { priceUsd: 'desc' }
      : sortBy === 'popular' ? { viewCount: 'desc' }
      : { createdAt: 'desc' };

    const [listings, total] = await this.prisma.$transaction([
      this.prisma.listing.findMany({
        where,
        include: {
          item: { include: { category: true, collection: true, tags: { include: { tag: true } } } },
          seller: { select: { id: true, username: true, avatarUrl: true, reputationScore: true, totalSales: true } },
        },
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.listing.count({ where }),
    ]);

    return { listings, total };
  }

  async getListingById(id: string) {
    const listing = await this.prisma.listing.findUnique({
      where: { id },
      include: {
        item: {
          include: {
            category: true,
            collection: true,
            priceHistory: { orderBy: { recordedAt: 'desc' }, take: 30 },
            saleRecords: { orderBy: { soldAt: 'desc' }, take: 10 },
            tags: { include: { tag: true } },
          },
        },
        seller: {
          select: {
            id: true, username: true, avatarUrl: true,
            reputationScore: true, totalSales: true, createdAt: true,
          },
        },
        events: { orderBy: { createdAt: 'desc' }, take: 10 },
      },
    });
    if (!listing) throw new AppError(ErrorCode.LISTING_NOT_FOUND, 'Listing not found.', 404);

    // Increment view count (non-blocking)
    this.prisma.listing.update({ where: { id }, data: { viewCount: { increment: 1 } } }).catch(() => {});
    return listing;
  }

  async getSellerListings(sellerId: string, page = 1, limit = 24) {
    const [listings, total] = await this.prisma.$transaction([
      this.prisma.listing.findMany({
        where: { sellerId },
        include: { item: true },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.listing.count({ where: { sellerId } }),
    ]);
    return { listings, total };
  }

  async expireStaleListings() {
    const result = await this.prisma.listing.updateMany({
      where: {
        status: ListingStatus.ACTIVE,
        expiresAt: { lt: new Date() },
      },
      data: { status: ListingStatus.EXPIRED },
    });
    if (result.count > 0) this.logger.log(`Expired ${result.count} stale listings`);
    return result.count;
  }

  async getFeaturedListings(limit = 8) {
    return this.prisma.listing.findMany({
      where: { status: ListingStatus.ACTIVE, item: { liquidity: { gt: 0 } } },
      include: {
        item: { include: { category: true, collection: true } },
        seller: { select: { id: true, username: true, avatarUrl: true } },
      },
      orderBy: [{ item: { liquidity: 'desc' } }, { createdAt: 'desc' }],
      take: limit,
    });
  }

  async getRecentlySold(limit = 12) {
    return this.prisma.saleRecord.findMany({
      include: { item: true, order: { include: { seller: { select: { id: true, username: true, avatarUrl: true } } } } },
      orderBy: { soldAt: 'desc' },
      take: limit,
    });
  }
}
