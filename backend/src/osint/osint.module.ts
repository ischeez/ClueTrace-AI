import { Module } from '@nestjs/common';
import { OsintService } from './osint.service';
import { OsintController } from './osint.controller';
import { AiModule } from '../ai/ai.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AiModule, AuthModule],
  controllers: [OsintController],
  providers: [OsintService],
})
export class OsintModule {}
