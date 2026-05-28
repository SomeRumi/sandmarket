import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const CACHE_TTL = 30_000; // 30s
let cache: Record<string, boolean> = {};
let cacheTime = 0;

@Injectable()
export class FeatureFlagsService {
  constructor(private readonly prisma: PrismaService) {}

  async getFlag(key: string, defaultValue = true): Promise<boolean> {
    if (Date.now() - cacheTime > CACHE_TTL) {
      const flags = await this.prisma.featureFlag.findMany();
      cache = Object.fromEntries(flags.map((f) => [f.key, f.value]));
      cacheTime = Date.now();
    }
    return key in cache ? cache[key] : defaultValue;
  }

  async getAllFlags(): Promise<Record<string, boolean>> {
    const flags = await this.prisma.featureFlag.findMany();
    return Object.fromEntries(flags.map((f) => [f.key, f.value]));
  }

  invalidateCache() { cacheTime = 0; }
}
