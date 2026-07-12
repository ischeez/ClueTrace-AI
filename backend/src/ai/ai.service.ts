import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';
import type { VerdictInput, VerdictResult } from '../osint/osint.types';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly client: GoogleGenAI | null;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get<string>('GEMINI_KEY')?.trim();
    this.client = apiKey ? new GoogleGenAI({ apiKey }) : null;

    if (!this.client) {
      this.logger.warn('GEMINI_KEY is not configured; deterministic verdicts are enabled');
    }
  }

  async generateVerdict(input: VerdictInput): Promise<VerdictResult> {
    if (!this.client) return this.fallbackVerdict(input);

    try {
      const response = await this.client.models.generateContent({
        model: this.configService.get<string>('GEMINI_MODEL')?.trim() || 'gemini-3.5-flash',
        contents: this.buildPrompt(input),
        config: {
          temperature: 0.2,
          maxOutputTokens: 700,
          abortSignal: AbortSignal.timeout(18_000),
        },
      });
      const text = response.text?.trim();

      if (!text) throw new Error('Gemini returned an empty response');
      return { text, provider: 'gemini' };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown Gemini error';
      this.logger.warn(`Gemini verdict unavailable: ${message}`);
      return this.fallbackVerdict(input);
    }
  }

  private buildPrompt(input: VerdictInput): string {
    const value = (item: string | number | null) => item ?? 'данные недоступны';

    return `Ты — ведущий эксперт по кибербезопасности и OSINT-аналитике.
Подготовь точный и понятный бизнес-вердикт по техническим данным сайта.
Не выдумывай факты и явно учитывай недоступные источники.

Данные проверки:
- Домен: ${input.domain}
- IP-адрес: ${value(input.ipAddress)}
- Возраст домена, дней: ${value(input.domainAgeDays)}
- Регистратор: ${value(input.registrar)}
- Детекты VirusTotal: ${value(input.maliciousCount)}
- Безопасные ответы VirusTotal: ${value(input.harmlessCount)}
- Расчётный риск: ${input.riskLevel}, ${input.riskScore}/100
- Достоверность данных: ${input.confidence}%
- Источники: DNS=${input.sources.dns}, WHOIS=${input.sources.whois}, репутация=${input.sources.reputation}

Ответь по-русски тремя короткими содержательными абзацами без Markdown и списков:
Краткий вердикт: можно ли взаимодействовать с доменом.
Анализ сигналов: какие факторы определили оценку.
Рекомендации: что проверить до передачи данных, оплаты или подписания договора.
Тон профессиональный, конкретный и без лишней воды.`;
  }

  private fallbackVerdict(input: VerdictInput): VerdictResult {
    const riskLabel = {
      LOW: 'низкий',
      MEDIUM: 'умеренный',
      HIGH: 'высокий',
      CRITICAL: 'критический',
    }[input.riskLevel];
    const detections = input.maliciousCount === null
      ? 'репутационный источник временно недоступен'
      : input.maliciousCount > 0
        ? `обнаружено срабатываний: ${input.maliciousCount}`
        : 'вредоносные срабатывания не обнаружены';
    const age = input.domainAgeDays === null
      ? 'возраст домена не подтверждён'
      : `возраст домена — ${input.domainAgeDays} дн.`;
    const action = input.riskLevel === 'LOW'
      ? 'Допустимо продолжить проверку контрагента, сохраняя стандартные меры безопасности.'
      : 'Не передавайте платёжные или конфиденциальные данные до ручной проверки владельца и реквизитов.';

    return {
      provider: 'fallback',
      text: `Краткий вердикт: расчётный риск — ${riskLabel} (${input.riskScore}/100).\n\nАнализ сигналов: ${detections}; ${age}. Достоверность доступных данных — ${input.confidence}%.\n\nРекомендации: ${action}`,
    };
  }
}
