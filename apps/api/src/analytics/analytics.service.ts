import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getMarketplaceStats() {
    const now = new Date();
    const day = new Date(now.getTime() - 86400000);
    const week = new Date(now.getTime() - 7 * 86400000);
    const month = new Date(now.getTime() - 30 * 86400000);

    const [
      totalUsers, activeListings, pendingDeposits, pendingWithdrawals,
      openDisputes, gmv24h, gmv7d, gmv30d, fees24h, fees7d, fees30d,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.listing.count({ where: { status: 'ACTIVE' } }),
      this.prisma.deposit.count({ where: { status: { in: ['PENDING', 'PROCESSING'] } } }),
      this.prisma.withdrawal.count({ where: { status: { in: ['PENDING', 'UNDER_REVIEW', 'APPROVED'] } } }),
      this.prisma.dispute.count({ where: { status: { in: ['OPEN', 'UNDER_REVIEW'] } } }),
      this.prisma.saleRecord.aggregate({ where: { soldAt: { gte: day } }, _sum: { price: true } }),
      this.prisma.saleRecord.aggregate({ where: { soldAt: { gte: week } }, _sum: { price: true } }),
      this.prisma.saleRecord.aggregate({ where: { soldAt: { gte: month } }, _sum: { price: true } }),
      this.prisma.saleRecord.aggregate({ where: { soldAt: { gte: day } }, _sum: { platformFee: true } }),
      this.prisma.saleRecord.aggregate({ where: { soldAt: { gte: week } }, _sum: { platformFee: true } }),
      this.prisma.saleRecord.aggregate({ where: { soldAt: { gte: month } }, _sum: { platformFee: true } }),
    ]);

    return {
      totalUsers,
      activeListings,
      pendingDeposits,
      pendingWithdrawals,
      openDisputes,
      gmv24h: gmv24h._sum.price ?? 0,
      gmv7d: gmv7d._sum.price ?? 0,
      gmv30d: gmv30d._sum.price ?? 0,
      feeRevenue24h: fees24h._sum.platformFee ?? 0,
      feeRevenue7d: fees7d._sum.platformFee ?? 0,
      feeRevenue30d: fees30d._sum.platformFee ?? 0,
    };
  }

  async getRevenueTimeSeries(days = 30) {
    const since = new Date(Date.now() - days * 86400000);
    const records = await this.prisma.saleRecord.findMany({
      where: { soldAt: { gte: since } },
      select: { soldAt: true, price: true, platformFee: true },
      orderBy: { soldAt: 'asc' },
    });

    // Group by day
    const byDay = new Map<string, { gmv: number; fees: number; sales: number }>();
    for (const r of records) {
      const day = r.soldAt.toISOString().slice(0, 10);
      const entry = byDay.get(day) ?? { gmv: 0, fees: 0, sales: 0 };
      entry.gmv += r.price;
      entry.fees += r.platformFee;
      entry.sales += 1;
      byDay.set(day, entry);
    }

    return Array.from(byDay.entries()).map(([date, data]) => ({ date, ...data }));
  }
}
