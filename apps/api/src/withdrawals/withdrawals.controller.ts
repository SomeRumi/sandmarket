import { Controller, Post, Get, Body, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsInt, IsString, Min, Max, IsObject } from 'class-validator';
import { WithdrawalsService } from './withdrawals.service';
import { JwtAuthGuard } from '../common/guards/auth.guard';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';
import { User } from '@prisma/client';

class RequestWithdrawalDto {
  @IsInt() @Min(1000) @Max(200000) amountCents!: number;
  @IsString() payoutMethod!: string;
  @IsObject() payoutDetails!: Record<string, string>;
}

@ApiTags('withdrawals')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'withdrawals', version: '1' })
export class WithdrawalsController {
  constructor(private readonly withdrawalsService: WithdrawalsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Request a withdrawal' })
  async requestWithdrawal(@CurrentUser() user: User, @Body() dto: RequestWithdrawalDto) {
    return this.withdrawalsService.requestWithdrawal(
      user.id, dto.amountCents, dto.payoutMethod, dto.payoutDetails,
    );
  }

  @Get()
  @ApiOperation({ summary: 'Get my withdrawal history' })
  async getWithdrawals(@CurrentUser() user: User, @Query() pagination: PaginationDto) {
    const { withdrawals, total } = await this.withdrawalsService.getUserWithdrawals(
      user.id, pagination.page, pagination.limit,
    );
    return paginate(withdrawals, total, pagination.page!, pagination.limit!);
  }
}
