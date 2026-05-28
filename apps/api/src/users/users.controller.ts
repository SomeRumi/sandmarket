import { Controller, Get, Put, Post, Param, Body, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsOptional, IsString, IsBoolean } from 'class-validator';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../common/guards/auth.guard';
import { CurrentUser, Public } from '../common/decorators/auth.decorators';
import { User } from '@prisma/client';
import { Request } from 'express';

class UpdateProfileDto {
  @IsOptional() @IsString() bio?: string;
  @IsOptional() @IsString() displayName?: string;
  @IsOptional() @IsString() twitterHandle?: string;
  @IsOptional() @IsString() discordHandle?: string;
}

class AcceptDocumentDto {
  @IsString() version!: string;
}

@ApiTags('users')
@Controller({ path: 'users', version: '1' })
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @ApiBearerAuth() @UseGuards(JwtAuthGuard)
  @Get('me')
  @ApiOperation({ summary: 'Get current user' })
  async getMe(@CurrentUser() user: User) { return this.usersService.getMe(user.id); }

  @ApiBearerAuth() @UseGuards(JwtAuthGuard)
  @Put('me/profile')
  @ApiOperation({ summary: 'Update profile' })
  async updateProfile(@CurrentUser() user: User, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(user.id, dto);
  }

  @ApiBearerAuth() @UseGuards(JwtAuthGuard)
  @Post('me/accept-terms')
  @ApiOperation({ summary: 'Accept terms of service' })
  async acceptTerms(@CurrentUser() user: User, @Body() dto: AcceptDocumentDto, @Req() req: Request) {
    await this.usersService.acceptTerms(user.id, dto.version, req.ip);
    return { accepted: true };
  }

  @ApiBearerAuth() @UseGuards(JwtAuthGuard)
  @Post('me/accept-privacy')
  @ApiOperation({ summary: 'Accept privacy policy' })
  async acceptPrivacy(@CurrentUser() user: User, @Body() dto: AcceptDocumentDto, @Req() req: Request) {
    await this.usersService.acceptPrivacy(user.id, dto.version, req.ip);
    return { accepted: true };
  }

  @Public()
  @Get(':username')
  @ApiOperation({ summary: 'Get public user profile' })
  async getProfile(@Param('username') username: string) {
    return this.usersService.getPublicProfile(username);
  }
}
