import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { WalletService } from './wallet.service';
import { LedgerService } from './ledger.service';
import { JwtAuthGuard } from '../common/guards/auth.guard';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';
import { User } from '@prisma/client';

@ApiTags('wallet')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'wallet', version: '1' })
export class WalletController {
  constructor(
    private readonly walletService: WalletService,
    private readonly ledgerService: LedgerService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get current wallet balance' })
  async getWallet(@CurrentUser() user: User) {
    const wallet = await this.walletService.getWallet(user.id);
    return {
      availableBalance: wallet.availableBalance,
      pendingBalance: wallet.pendingBalance,
      heldBalance: wallet.heldBalance,
      frozenBalance: wallet.frozenBalance,
      totalDeposited: wallet.totalDeposited,
      totalWithdrawn: wallet.totalWithdrawn,
      currency: wallet.currency,
    };
  }

  @Get('transactions')
  @ApiOperation({ summary: 'Get wallet transaction history' })
  async getTransactions(@CurrentUser() user: User, @Query() pagination: PaginationDto) {
    const wallet = await this.walletService.getWallet(user.id);
    const { entries, total } = await this.ledgerService.getWalletLedger(
      wallet.id,
      pagination.page,
      pagination.limit,
    );
    return paginate(entries, total, pagination.page!, pagination.limit!);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get wallet stats (total bought, sold, fees)' })
  async getStats(@CurrentUser() user: User) {
    return this.walletService.getTransactionStats(user.id);
  }
}
