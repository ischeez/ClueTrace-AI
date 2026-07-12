import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from './auth.service';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { user?: unknown }>();
    const header = request.headers['x-api-key'];
    const apiKey = Array.isArray(header) ? header[0] : header;

    if (!apiKey?.trim()) {
      throw new UnauthorizedException('API-ключ не передан');
    }

    const user = await this.authService.validateKey(apiKey.trim());
    if (!user) throw new UnauthorizedException('API-ключ недействителен');

    request.user = user;
    return true;
  }
}
