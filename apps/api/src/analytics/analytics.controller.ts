import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';
import { Public } from '../common/decorators/auth.decorators';

@ApiTags('analytics')
@Controller({ path: 'analytics', version: '1' })
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Public() @Get('marketplace')
  @ApiOperation({ summary: 'Get public marketplace stats' })
  async getMarketplaceStats() { return this.analyticsService.getMarketplaceStats(); }

  @Public() @Get('revenue')
  @ApiOperation({ summary: 'Get revenue time series (admin)' })
  async getRevenue(@Query('days') days?: number) {
    return this.analyticsService.getRevenueTimeSeries(days);
  }
}
