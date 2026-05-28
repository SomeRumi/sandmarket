import {
  Controller, Post, Get, Body, Query, Req, Headers,
  UseGuards, HttpCode, HttpStatus, RawBodyRequest,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsInt, Min, Max } from 'class-validator';
import { DepositsService } from './deposits.service';
import { JwtAuthGuard } from '../common/guards/auth.guard';
import { CurrentUser, Public } from '../common/decorators/auth.decorators';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';
import { User } from '@prisma/client';
import { Request } from 'express';

class CreateDepositDto {
  @IsInt() @Min(500) @Max(500000) amountCents!: number;
}

@ApiTags('deposits')
@Controller({ path: 'deposits', version: '1' })
export class DepositsController {
  constructor(private readonly depositsService: DepositsService) {}

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('intent')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a deposit payment intent' })
  async createIntent(
    @CurrentUser() user: User,
    @Body() dto: CreateDepositDto,
    @Req() req: Request,
  ) {
    return this.depositsService.createDepositIntent(
      user.id,
      dto.amountCents,
      req.ip,
      (req.headers['cf-ipcountry'] as string) || undefined,
    );
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get()
  @ApiOperation({ summary: 'Get my deposit history' })
  async getDeposits(@CurrentUser() user: User, @Query() pagination: PaginationDto) {
    const { deposits, total } = await this.depositsService.getUserDeposits(
      user.id, pagination.page, pagination.limit,
    );
    return paginate(deposits, total, pagination.page!, pagination.limit!);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('config')
  @ApiOperation({ summary: 'Get deposit config (publishable key, limits)' })
  async getConfig() {
    return {
      publishableKey: this.depositsService.getPublishableKey(),
      minAmountCents: parseInt(process.env.MIN_DEPOSIT_USD_CENTS || '500'),
      maxAmountCents: parseInt(process.env.MAX_DEPOSIT_USD_CENTS || '500000'),
      currency: 'USD',
    };
  }

  /** Raw body required for Stripe webhook signature verification */
  @Public()
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Payment provider webhook (Stripe)' })
  async handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string,
  ) {
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body));
    return this.depositsService.handleWebhook(rawBody, signature || '');
  }
}
