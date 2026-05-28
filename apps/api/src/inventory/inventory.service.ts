import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface InventoryItem {
  assetId: string;
  name: string;
  imageUrl?: string;
  tradable: boolean;
  marketable: boolean;
  tags?: string[];
}

export abstract class InventoryProvider {
  abstract fetchInventory(steamId: string): Promise<InventoryItem[]>;
}

@Injectable()
export class MockInventoryProvider extends InventoryProvider {
  async fetchInventory(steamId: string): Promise<InventoryItem[]> {
    // Returns deterministic mock inventory based on steamId
    const count = (parseInt(steamId.slice(-2), 16) % 8) + 2;
    return Array.from({ length: count }, (_, i) => ({
      assetId: `asset_${steamId}_${i}`,
      name: ['Neon Helmet', 'Chrome Suit', 'Pixel Wings', 'Golden Crown', 'Shadow Cape', 'Void Mask', 'Spark Boots', 'Crystal Sword'][i % 8],
      imageUrl: `https://picsum.photos/seed/${steamId}${i}/200/200`,
      tradable: i !== 1,
      marketable: i !== 1,
    }));
  }
}

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);
  private readonly provider: InventoryProvider;

  constructor(private readonly prisma: PrismaService) {
    this.provider = new MockInventoryProvider();
  }

  async syncUserInventory(userId: string) {
    const linkedAccount = await this.prisma.linkedAccount.findFirst({
      where: { userId, provider: 'steam' },
    });
    if (!linkedAccount) return { synced: 0, error: 'No Steam account linked' };

    const job = await this.prisma.inventorySyncJob.create({
      data: { userId, status: 'RUNNING', startedAt: new Date() },
    });

    try {
      const items = await this.provider.fetchInventory(linkedAccount.providerAccountId);

      for (const item of items) {
        const dbItem = await this.prisma.item.findFirst({ where: { name: item.name } });
        if (!dbItem) continue;

        await this.prisma.itemOwnership.upsert({
          where: { userId_assetId: { userId, assetId: item.assetId } },
          create: {
            userId, itemId: dbItem.id, assetId: item.assetId,
            tradable: item.tradable, marketable: item.marketable, verifiedAt: new Date(),
          },
          update: { tradable: item.tradable, marketable: item.marketable, verifiedAt: new Date() },
        });
      }

      await this.prisma.inventorySyncJob.update({
        where: { id: job.id },
        data: { status: 'COMPLETED', itemCount: items.length, completedAt: new Date() },
      });

      return { synced: items.length };
    } catch (err: any) {
      await this.prisma.inventorySyncJob.update({
        where: { id: job.id },
        data: { status: 'FAILED', error: err.message, completedAt: new Date() },
      });
      throw err;
    }
  }

  async getUserInventory(userId: string) {
    return this.prisma.itemOwnership.findMany({
      where: { userId, tradable: true },
      include: { item: { include: { category: true, collection: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }
}
