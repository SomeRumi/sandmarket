import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Logger } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request } from 'express';
import { randomUUID } from 'crypto';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<Request>();
    const requestId = (req.headers['x-request-id'] as string) || randomUUID();
    const { method, url, ip } = req;
    const start = Date.now();

    req.headers['x-request-id'] = requestId;

    return next.handle().pipe(
      tap({
        next: () => {
          const res = context.switchToHttp().getResponse();
          const ms = Date.now() - start;
          this.logger.log(`[${requestId}] ${method} ${url} ${res.statusCode} +${ms}ms ip=${ip}`);
        },
        error: (err: Error) => {
          const ms = Date.now() - start;
          this.logger.error(`[${requestId}] ${method} ${url} ERROR +${ms}ms: ${err.message}`);
        },
      }),
    );
  }
}
