import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHealth() {
    return {
      service: 'ClueTrace API',
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }
}
