import { Controller, Get, Post, Put, Body, Param, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsString, IsBoolean, IsOptional, IsEnum } from 'class-validator';
import { AdminService } from './admin.service';
import { WithdrawalsService } from '../withdrawals/withdrawals.service';
import { DisputesService } from '../disputes/disputes.service';
import { JwtAuthGuard, RolesGuard } from '../common/guards/auth.guard';
import { CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';
import { UserRole, UserStatus } from '@sandmarket/types';
import { User } from '@prisma/client';

class UpdateSettingDto { @IsString() value!: string; }
class SetFlagDto { @IsBoolean() value!: boolean; }
class AdminNoteDto { @IsString() content!: string; }
class BanUserDto { @IsString() reason!: string; }
class ChangeRoleDto { @IsEnum(UserRole) role!: UserRole; }
class RejectWithdrawalDto { @IsString() reason!: string; }
class ResolveDisputeDto { @IsString() resolution!: string; }
class ReviewListingDto { @IsString() reason!: string; }

const ADMIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE_ADMIN, UserRole.SUPPORT_AGENT, UserRole.MODERATOR];

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.FINANCE_ADMIN, UserRole.SUPPORT_AGENT, UserRole.MODERATOR)
@Controller({ path: 'admin', version: '1' })
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly withdrawalsService: WithdrawalsService,
    private readonly disputesService: DisputesService,
  ) {}

  @Get('stats')
  @ApiOperation({ summary: 'Admin dashboard overview' })
  async getStats() {
    const [settings, flags, queue] = await Promise.all([
      this.adminService.getSiteSettings(),
      this.adminService.getFeatureFlags(),
      this.adminService.getManualReviewQueue(),
    ]);
    return { settings, flags, reviewQueue: queue };
  }

  @Get('users')
  async getUsers(@Query() p: PaginationDto, @Query('status') status?: UserStatus, @Query('q') q?: string) {
    const { users, total } = await this.adminService.getUsers(p.page, p.limit, status, q);
    return paginate(users, total, p.page!, p.limit!);
  }

  @Get('users/:id')
  async getUserDetail(@Param('id') id: string) { return this.adminService.getUserDetail(id); }

  @Post('users/:id/ban')
  @Roles(UserRole.ADMIN)
  async banUser(@CurrentUser() actor: User, @Param('id') id: string, @Body() dto: BanUserDto) {
    return this.adminService.banUser(id, actor.id, dto.reason);
  }

  @Post('users/:id/freeze')
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADMIN)
  async freezeUser(@CurrentUser() actor: User, @Param('id') id: string, @Body() dto: BanUserDto) {
    return this.adminService.freezeUser(id, actor.id, dto.reason);
  }

  @Post('users/:id/unfreeze')
  @Roles(UserRole.ADMIN)
  async unfreezeUser(@CurrentUser() actor: User, @Param('id') id: string) {
    return this.adminService.unfreezeUser(id, actor.id);
  }

  @Put('users/:id/role')
  @Roles(UserRole.ADMIN)
  async changeRole(@CurrentUser() actor: User, @Param('id') id: string, @Body() dto: ChangeRoleDto) {
    return this.adminService.changeUserRole(id, actor.id, dto.role as any);
  }

  @Post('users/:id/notes')
  async addNote(@CurrentUser() actor: User, @Param('id') id: string, @Body() dto: AdminNoteDto) {
    return this.adminService.addAdminNote(id, 'user', actor.id, dto.content);
  }

  @Get('listings')
  async getListings(@Query() p: PaginationDto, @Query('status') status?: string) {
    const { listings, total } = await this.adminService.getListings(status as any, p.page, p.limit);
    return paginate(listings, total, p.page!, p.limit!);
  }

  @Post('listings/:id/review')
  async reviewListing(@CurrentUser() actor: User, @Param('id') id: string, @Body() dto: ReviewListingDto) {
    return this.adminService.putListingUnderReview(id, actor.id, dto.reason);
  }

  @Get('deposits')
  async getDeposits(@Query() p: PaginationDto, @Query('status') status?: string) {
    const { deposits, total } = await this.adminService.getDeposits(status, p.page, p.limit);
    return paginate(deposits, total, p.page!, p.limit!);
  }

  @Get('withdrawals')
  async getWithdrawals(@Query() p: PaginationDto, @Query('status') status?: string) {
    const { withdrawals, total } = await this.adminService.getWithdrawals(status, p.page, p.limit);
    return paginate(withdrawals, total, p.page!, p.limit!);
  }

  @Post('withdrawals/:id/approve')
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADMIN)
  async approveWithdrawal(@CurrentUser() actor: User, @Param('id') id: string) {
    return this.withdrawalsService.approveWithdrawal(id, actor.id);
  }

  @Post('withdrawals/:id/reject')
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADMIN)
  async rejectWithdrawal(@CurrentUser() actor: User, @Param('id') id: string, @Body() dto: RejectWithdrawalDto) {
    return this.withdrawalsService.rejectWithdrawal(id, actor.id, dto.reason);
  }

  @Post('withdrawals/:id/paid')
  @Roles(UserRole.ADMIN, UserRole.FINANCE_ADMIN)
  async markWithdrawalPaid(@CurrentUser() actor: User, @Param('id') id: string) {
    return this.withdrawalsService.markPaid(id, actor.id);
  }

  @Get('disputes')
  async getDisputes(@Query() p: PaginationDto, @Query('status') status?: string) {
    const { disputes, total } = await this.disputesService.getAllDisputes(status as any, p.page, p.limit);
    return paginate(disputes, total, p.page!, p.limit!);
  }

  @Post('disputes/:id/resolve')
  @Roles(UserRole.ADMIN, UserRole.SUPPORT_AGENT)
  async resolveDispute(@CurrentUser() actor: User, @Param('id') id: string, @Body() dto: ResolveDisputeDto) {
    return this.disputesService.resolveDispute(id, actor.id, dto.resolution);
  }

  @Get('ledger')
  async getLedger(@Query() p: PaginationDto, @Query('userId') userId?: string) {
    const { entries, total } = await this.adminService.getLedgerEntries(userId, p.page, p.limit);
    return paginate(entries, total, p.page!, p.limit!);
  }

  @Get('audit-logs')
  async getAuditLogs(@Query() p: PaginationDto, @Query('targetId') targetId?: string) {
    const { logs, total } = await this.adminService.getAuditLogs(p.page, p.limit, targetId);
    return paginate(logs, total, p.page!, p.limit!);
  }

  @Get('settings')
  async getSettings() { return this.adminService.getSiteSettings(); }

  @Put('settings/:key')
  @Roles(UserRole.ADMIN)
  async updateSetting(@CurrentUser() actor: User, @Param('key') key: string, @Body() dto: UpdateSettingDto) {
    return this.adminService.updateSiteSetting(key, dto.value, actor.id);
  }

  @Get('feature-flags')
  async getFlags() { return this.adminService.getFeatureFlags(); }

  @Put('feature-flags/:key')
  @Roles(UserRole.ADMIN)
  async setFlag(@CurrentUser() actor: User, @Param('key') key: string, @Body() dto: SetFlagDto) {
    return this.adminService.setFeatureFlag(key, dto.value, actor.id);
  }

  @Get('review-queue')
  async getReviewQueue() { return this.adminService.getManualReviewQueue(); }
}
