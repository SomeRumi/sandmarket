import { Controller, Get, Post, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { TradeService } from './trade.service';
import { JwtAuthGuard } from '../common/guards/auth.guard';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { User } from '@prisma/client';

@ApiTags('trades')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'trades', version: '1' })
export class TradeController {
  constructor(private readonly tradeService: TradeService) {}

  @Get('order/:orderId')
  @ApiOperation({ summary: 'Get trade session for an order' })
  async getTradeSession(@Param('orderId') orderId: string, @CurrentUser() _user: User) {
    return this.tradeService.getTradeSession(orderId);
  }

  @Post('order/:orderId/initiate')
  @ApiOperation({ summary: 'Manually initiate trade (admin/dev)' })
  async initiateTrade(@Param('orderId') orderId: string) {
    return this.tradeService.initiateTradeForOrder(orderId);
  }
}
