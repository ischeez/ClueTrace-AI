import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { OsintService } from './osint.service';
import { ApiKeyGuard } from '../auth/api-key.guard';

type AuthenticatedRequest = Request & { user: { id: string } };

@Controller('osint')
export class OsintController {
  constructor(private readonly osintService: OsintService) {}

  @Get(['quick-check', 'osint/quick-check'])
  @UseGuards(ApiKeyGuard)
  quickCheck(@Query('domain') domain: string, @Req() request: AuthenticatedRequest) {
    return this.osintService.checkAndLogCompany(request.user.id, domain);
  }
}

