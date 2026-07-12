import { BadRequestException } from '@nestjs/common';
import { parse } from 'tldts';

export class DomainName {
  static parse(value: unknown): string {
    if (typeof value !== 'string' || !value.trim()) {
      throw new BadRequestException('Укажите домен или ссылку для проверки');
    }

    const input = value.trim();
    const candidate = /^[a-z][a-z\d+.-]*:\/\//i.test(input)
      ? input
      : `https://${input}`;

    let hostname: string;
    try {
      const url = new URL(candidate);
      if (!['http:', 'https:'].includes(url.protocol)) {
        throw new Error('Unsupported protocol');
      }
      hostname = url.hostname
        .toLowerCase()
        .replace(/^www\./, '')
        .replace(/\.$/, '');
    } catch {
      throw new BadRequestException('Ссылка или домен имеют неверный формат');
    }

    const parsed = parse(hostname, { allowPrivateDomains: true });
    if (hostname.length > 253 || parsed.isIp || !parsed.domain || !parsed.publicSuffix) {
      throw new BadRequestException('Введите публичный домен, например example.com');
    }

    return hostname;
  }
}
