import { Controller, Get, Post, Body, Param, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';
import { OrderService } from './order.service';
import { JwtAuthGuard } from '../common/guards/auth.guard';
import { CurrentUser, IdempotencyKey } from '../common/decorators/auth.decorators';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';
import { User } from '@prisma/client';

class CreateOrderDto {
  @IsString() listingId!: string;
}

@ApiTags('orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'orders', version: '1' })
export class OrdersController {
  constructor(private readonly orderService: OrderService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Purchase a listing' })
  async createOrder(
    @CurrentUser() user: User,
    @Body() dto: CreateOrderDto,
    @IdempotencyKey() ikey?: string,
  ) {
    return this.orderService.createOrder(user.id, dto.listingId, ikey);
  }

  @Get()
  @ApiOperation({ summary: 'Get my purchase history' })
  async getMyPurchases(@CurrentUser() user: User, @Query() pagination: PaginationDto) {
    const { orders, total } = await this.orderService.getUserOrders(
      user.id, 'buyer', pagination.page!, pagination.limit!,
    );
    return paginate(orders, total, pagination.page!, pagination.limit!);
  }

  @Get('sales')
  @ApiOperation({ summary: 'Get my sales history' })
  async getMySales(@CurrentUser() user: User, @Query() pagination: PaginationDto) {
    const { orders, total } = await this.orderService.getUserOrders(
      user.id, 'seller', pagination.page!, pagination.limit!,
    );
    return paginate(orders, total, pagination.page!, pagination.limit!);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get order by ID' })
  async getOrder(@CurrentUser() user: User, @Param('id') id: string) {
    return this.orderService.getOrderById(id, user.id);
  }
}
