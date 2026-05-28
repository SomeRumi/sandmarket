import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { InventoryService } from './inventory.service';
import { JwtAuthGuard } from '../common/guards/auth.guard';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { User } from '@prisma/client';

@ApiTags('inventory')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'inventory', version: '1' })
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get()
  @ApiOperation({ summary: 'Get my S&box inventory' })
  async getInventory(@CurrentUser() user: User) {
    return this.inventoryService.getUserInventory(user.id);
  }

  @Post('sync')
  @ApiOperation({ summary: 'Sync inventory from Steam/S&box' })
  async sync(@CurrentUser() user: User) {
    return this.inventoryService.syncUserInventory(user.id);
  }
}
