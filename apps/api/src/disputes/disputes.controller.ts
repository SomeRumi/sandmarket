import { Controller, Get, Post, Body, Param, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';
import { DisputesService } from './disputes.service';
import { JwtAuthGuard } from '../common/guards/auth.guard';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';
import { User } from '@prisma/client';

class OpenDisputeDto {
  @IsString() orderId!: string;
  @IsString() reason!: string;
  @IsOptional() @IsString() description?: string;
}

class AddEvidenceDto {
  @IsString() type!: string;
  @IsOptional() @IsString() content?: string;
  @IsOptional() @IsString() url?: string;
}

@ApiTags('disputes')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'disputes', version: '1' })
export class DisputesController {
  constructor(private readonly disputesService: DisputesService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Open a dispute for an order' })
  async openDispute(@CurrentUser() user: User, @Body() dto: OpenDisputeDto) {
    return this.disputesService.openDispute(user.id, dto.orderId, dto.reason, dto.description);
  }

  @Get()
  @ApiOperation({ summary: 'Get my disputes' })
  async getMyDisputes(@CurrentUser() user: User, @Query() pagination: PaginationDto) {
    const { disputes, total } = await this.disputesService.getUserDisputes(user.id, pagination.page, pagination.limit);
    return paginate(disputes, total, pagination.page!, pagination.limit!);
  }

  @Post(':id/evidence')
  @ApiOperation({ summary: 'Add evidence to a dispute' })
  async addEvidence(@CurrentUser() user: User, @Param('id') id: string, @Body() dto: AddEvidenceDto) {
    return this.disputesService.addEvidence(id, user.id, dto.type, dto.content, dto.url);
  }
}
