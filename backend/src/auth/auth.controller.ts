import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { ApiKeyGuard } from './api-key.guard';

type AuthenticatedRequest = Request & { user: unknown };

@Controller('auth')
export class AuthController {
  @Get('profile')
  @UseGuards(ApiKeyGuard)
  getProfile(@Req() request: AuthenticatedRequest) {
    return request.user;
  }
}
