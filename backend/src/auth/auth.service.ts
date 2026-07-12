import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuthService {
  constructor(private readonly prismaService: PrismaService) {}

  validateKey(apiKey: string) {
    return this.prismaService.user.findUnique({
      where: { apiKey },
      select: { id: true, username: true, role: true, createdAt: true },
    });
  }
}
