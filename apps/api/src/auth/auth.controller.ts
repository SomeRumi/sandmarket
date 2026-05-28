import {
  Controller,
  Get,
  Post,
  Body,
  Req,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
  Delete,
  Param,
  Version,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from '../common/guards/auth.guard';
import { CurrentUser, Public } from '../common/decorators/auth.decorators';
import { IsString, IsNotEmpty } from 'class-validator';
import { User } from '@prisma/client';

class RefreshTokenDto {
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;
}

/**
 * Auth controller.
 *
 * Steam login flow:
 *   GET /api/v1/auth/steam          → redirects to Steam OpenID
 *   GET /api/v1/auth/steam/callback → Steam redirects here after auth
 *
 * For dev/test, a mock endpoint is available:
 *   POST /api/v1/auth/dev-login (non-production only)
 */
@ApiTags('auth')
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Get('steam')
  @ApiOperation({ summary: 'Initiate Steam OpenID login' })
  steamLogin(@Res() res: Response) {
    const realm = process.env.STEAM_REALM || 'http://localhost:3001';
    const returnTo = process.env.STEAM_RETURN_URL || 'http://localhost:3001/api/v1/auth/steam/callback';
    // Build the OpenID URL for Steam
    const steamOpenIdUrl =
      `https://steamcommunity.com/openid/login` +
      `?openid.ns=http://specs.openid.net/auth/2.0` +
      `&openid.mode=checkid_setup` +
      `&openid.return_to=${encodeURIComponent(returnTo)}` +
      `&openid.realm=${encodeURIComponent(realm)}` +
      `&openid.identity=http://specs.openid.net/auth/2.0/identifier_select` +
      `&openid.claimed_id=http://specs.openid.net/auth/2.0/identifier_select`;
    res.redirect(steamOpenIdUrl);
  }

  @Public()
  @Get('steam/callback')
  @ApiOperation({ summary: 'Steam OpenID callback' })
  async steamCallback(@Req() req: Request, @Res() res: Response) {
    // Extract steamId from openid.claimed_id query param
    const claimedId = req.query['openid.claimed_id'] as string;
    if (!claimedId) {
      const webUrl = process.env.WEB_URL || 'http://localhost:3000';
      return res.redirect(`${webUrl}/auth/error?reason=steam_auth_failed`);
    }

    const steamIdMatch = claimedId.match(/\/(\d+)$/);
    if (!steamIdMatch) {
      return res.redirect(`${process.env.WEB_URL}/auth/error?reason=invalid_steam_id`);
    }

    const steamId = steamIdMatch[1];
    const profile = {
      id: steamId,
      displayName: `Steam User ${steamId.slice(-6)}`,
      photos: [{ value: `https://avatars.steamstatic.com/default.jpg` }],
    };

    const user = await this.authService.findOrCreateSteamUser(
      profile,
      req.ip,
    );

    const { accessToken, refreshToken } = await this.authService.issueTokens(
      user.id,
      req.ip,
      req.headers['user-agent'],
    );

    const webUrl = process.env.WEB_URL || 'http://localhost:3000';
    res.redirect(
      `${webUrl}/auth/callback?accessToken=${accessToken}&refreshToken=${refreshToken}`,
    );
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token' })
  async refresh(@Body() dto: RefreshTokenDto, @Req() req: Request) {
    return this.authService.refreshTokens(dto.refreshToken, req.ip, req.headers['user-agent']);
  }

  @Post('logout')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke current session' })
  async logout(@CurrentUser() user: User, @Req() req: Request) {
    const token = req.headers['authorization']?.split(' ')[1];
    if (token) {
      await this.authService.revokeSession(user.id, token);
    }
  }

  @Post('logout-all')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke all sessions' })
  async logoutAll(@CurrentUser() user: User) {
    await this.authService.revokeAllSessions(user.id);
  }

  @Get('sessions')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get active sessions' })
  async getSessions(@CurrentUser() user: User) {
    return this.authService.getActiveSessions(user.id);
  }

  @Delete('sessions/:sessionId')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke a specific session' })
  async revokeSession(@CurrentUser() user: User, @Param('sessionId') sessionId: string) {
    // Only allow revoking own sessions
    const session = await this.authService['prisma'].session.findFirst({
      where: { id: sessionId, userId: user.id },
    });
    if (session) {
      await this.authService['prisma'].session.update({
        where: { id: sessionId },
        data: { revokedAt: new Date() },
      });
    }
  }

  // ── Dev-only mock login ────────────────────────────────────────────────────
  @Public()
  @Post('dev-login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[DEV ONLY] Login as a test user by username' })
  async devLogin(
    @Body() body: { username: string },
    @Req() req: Request,
    @Res() res: Response,
  ) {
    if (process.env.NODE_ENV === 'production') {
      return res.status(403).json({ error: 'Not available in production' });
    }

    const user = await this.authService['prisma'].user.findFirst({
      where: { username: body.username },
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const tokens = await this.authService.issueTokens(user.id, req.ip, req.headers['user-agent']);
    return res.json({ success: true, data: tokens });
  }
}
