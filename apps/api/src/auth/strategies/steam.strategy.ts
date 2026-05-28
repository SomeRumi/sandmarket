import { Injectable, Logger } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { AuthService } from '../auth.service';

/**
 * Steam OpenID 2.0 authentication strategy.
 * Uses passport-steam which handles the OpenID handshake.
 * In dev mode (no STEAM_API_KEY), falls back to a mock strategy.
 */
@Injectable()
export class SteamStrategy {
  private readonly logger = new Logger(SteamStrategy.name);
  readonly name = 'steam';

  constructor(private readonly authService: AuthService) {}

  /**
   * Validate a Steam profile after successful OpenID verification.
   * Called by the passport middleware after Steam redirects back.
   */
  async validate(
    _identifier: string,
    profile: { id: string; displayName: string; photos: { value: string }[] },
    done: (error: unknown, user?: unknown) => void,
  ) {
    try {
      const user = await this.authService.findOrCreateSteamUser(profile);
      done(null, user);
    } catch (err) {
      this.logger.error('Steam validation failed', err);
      done(err);
    }
  }
}
