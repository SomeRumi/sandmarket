// items.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AppError, ErrorCode } from '@sandmarket/types';

@Injectable()
export class ItemsService {
  constructor(private readonly prisma: PrismaService) {}

  async getItem(id: string) {
    const item = await this.prisma.item.findUnique({
      where: { id },
      include: {
        category: true, collection: true,
        tags: { include: { tag: true } },
        priceHistory: { orderBy: { recordedAt: 'desc' }, take: 90 },
        saleRecords: { orderBy: { soldAt: 'desc' }, take: 20 },
      },
    });
    if (!item) throw new AppError(ErrorCode.ITEM_NOT_FOUND, 'Item not found.', 404);
    return item;
  }

  async searchItems(q?: string, categorySlug?: string, page = 1, limit = 24) {
    const where: any = { marketEnabled: true };
    if (q) where.name = { contains: q, mode: 'insensitive' };
    if (categorySlug) where.category = { slug: categorySlug };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.item.findMany({ where, include: { category: true, collection: true }, orderBy: { totalSales: 'desc' }, skip: (page - 1) * limit, take: limit }),
      this.prisma.item.count({ where }),
    ]);
    return { items, total };
  }

  async getCollections() {
    return this.prisma.collection.findMany({ orderBy: [{ featured: 'desc' }, { sortOrder: 'asc' }] });
  }

  async getCategories() {
    return this.prisma.category.findMany({ orderBy: { sortOrder: 'asc' } });
  }

  async getItemPriceHistory(itemId: string, days = 30) {
    const since = new Date(Date.now() - days * 86400000);
    return this.prisma.priceHistory.findMany({
      where: { itemId, recordedAt: { gte: since } },
      orderBy: { recordedAt: 'asc' },
    });
  }

  async getMarketStats(itemId: string) {
    const [listings, sales] = await this.prisma.$transaction([
      this.prisma.listing.aggregate({ where: { itemId, status: 'ACTIVE' }, _count: true, _min: { priceUsd: true }, _avg: { priceUsd: true } }),
      this.prisma.saleRecord.aggregate({ where: { itemId }, _count: true, _avg: { price: true }, _sum: { price: true } }),
    ]);
    const last24h = new Date(Date.now() - 86400000);
    const volume24h = await this.prisma.saleRecord.aggregate({ where: { itemId, soldAt: { gte: last24h } }, _sum: { price: true }, _count: true });
    return {
      activeListings: listings._count,
      lowestAsk: listings._min.priceUsd,
      avgAsk: listings._avg.priceUsd,
      totalSales: sales._count,
      avgSalePrice: sales._avg.price,
      volume24h: volume24h._sum.price ?? 0,
      sales24h: volume24h._count,
    };
  }
}
