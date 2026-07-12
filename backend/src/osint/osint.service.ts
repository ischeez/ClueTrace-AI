import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RiskLevel } from '@prisma/client';
import dns from 'node:dns/promises';
import { getDomain } from 'tldts';
import { AiService } from '../ai/ai.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainName } from './domain-name';
import type {
  ReputationSignal,
  RiskAssessment,
  SourceState,
  WhoisSignal,
} from './osint.types';

@Injectable()
export class OsintService {
  private readonly logger = new Logger(OsintService.name);
  private readonly sourceTimeoutMs = 12_000;

  constructor(
    private readonly configService: ConfigService,
    private readonly prismaService: PrismaService,
    private readonly aiService: AiService,
  ) {}

  async checkAndLogCompany(userId: string, input: string) {
    const domain = DomainName.parse(input);
    const [dnsResult, whoisResult, reputationResult] = await Promise.allSettled([
      this.withTimeout(this.resolveIp(domain), 'DNS'),
      this.withTimeout(this.getWhoisData(domain), 'WHOIS'),
      this.withTimeout(this.checkReputation(domain), 'VirusTotal'),
    ]);

    this.logSourceFailure(domain, 'DNS', dnsResult);
    this.logSourceFailure(domain, 'WHOIS', whoisResult);
    this.logSourceFailure(domain, 'VirusTotal', reputationResult);

    const ipAddress = dnsResult.status === 'fulfilled' ? dnsResult.value : null;
    const whoisData: WhoisSignal = whoisResult.status === 'fulfilled'
      ? whoisResult.value
      : { registrar: null, domainAgeDays: null };
    const reputation: ReputationSignal = reputationResult.status === 'fulfilled'
      ? reputationResult.value
      : { maliciousCount: null, harmlessCount: null };
    const sources = {
      dns: this.sourceState(dnsResult),
      whois: this.sourceState(whoisResult),
      reputation: this.sourceState(reputationResult),
    };
    const risk = this.calculateRisk(
      reputation.maliciousCount,
      whoisData.domainAgeDays,
      Object.values(sources).filter((state) => state === 'ready').length,
    );

    const verdict = await this.aiService.generateVerdict({
      domain,
      ipAddress,
      ...whoisData,
      ...reputation,
      ...risk,
      sources,
    });
    const scan = await this.prismaService.$transaction(async (transaction) => {
      const company = await transaction.company.upsert({
        where: { domain },
        update: {
          ip: ipAddress,
          registrar: whoisData.registrar,
          domainAgeDays: whoisData.domainAgeDays,
          riskScore: risk.riskScore,
          riskLevel: risk.riskLevel,
        },
        create: {
          domain,
          ip: ipAddress,
          registrar: whoisData.registrar,
          domainAgeDays: whoisData.domainAgeDays,
          riskScore: risk.riskScore,
          riskLevel: risk.riskLevel,
        },
      });

      return transaction.scanHistory.create({
        data: {
          userId,
          companyId: company.id,
          aiVerdict: verdict.text,
        },
        include: { company: true },
      });
    });

    return {
      ...scan,
      analysis: {
        maliciousCount: reputation.maliciousCount,
        harmlessCount: reputation.harmlessCount,
        confidence: risk.confidence,
        aiProvider: verdict.provider,
        sources,
      },
    };
  }

  calculateRisk(
    maliciousCount: number | null,
    domainAgeDays: number | null,
    readySources = 3,
  ): RiskAssessment {
    let score: number;

    if (maliciousCount === null) score = 20;
    else if (maliciousCount >= 10) score = 92;
    else if (maliciousCount >= 4) score = 72;
    else if (maliciousCount >= 1) score = 48;
    else score = 5;

    if (domainAgeDays === null) score += 8;
    else if (domainAgeDays < 30) score += 28;
    else if (domainAgeDays < 180) score += 16;
    else if (domainAgeDays < 365) score += 8;

    score = Math.min(100, Math.max(0, score));
    const riskLevel = score >= 80
      ? RiskLevel.CRITICAL
      : score >= 55
        ? RiskLevel.HIGH
        : score >= 25
          ? RiskLevel.MEDIUM
          : RiskLevel.LOW;

    return {
      riskScore: score,
      riskLevel,
      confidence: Math.round((Math.min(3, Math.max(0, readySources)) / 3) * 100),
    };
  }

  private async resolveIp(domain: string): Promise<string> {
    const lookup = await dns.lookup(domain);
    return lookup.address;
  }

  private async getWhoisData(domain: string): Promise<WhoisSignal> {
    const registrableDomain = getDomain(domain, { allowPrivateDomains: true }) ?? domain;
    const response = await fetch(
      `https://rdap.org/domain/${encodeURIComponent(registrableDomain)}`,
      {
        headers: { accept: 'application/rdap+json, application/json' },
        signal: AbortSignal.timeout(this.sourceTimeoutMs),
      },
    );

    if (!response.ok) {
      throw new Error(`RDAP responded with HTTP ${response.status}`);
    }

    const record = await response.json() as {
      events?: Array<{ eventAction?: string; eventDate?: string }>;
      entities?: Array<{
        roles?: string[];
        handle?: string;
        vcardArray?: [string, Array<[string, unknown, string, unknown]>];
      }>;
    };
    const creationDate = record.events?.find(
      (event) => event.eventAction === 'registration',
    )?.eventDate;
    const createdAt = creationDate ? new Date(creationDate) : null;
    const domainAgeDays = createdAt && !Number.isNaN(createdAt.getTime())
      ? Math.max(0, Math.floor((Date.now() - createdAt.getTime()) / 86_400_000))
      : null;
    const registrarEntity = record.entities?.find((entity) => entity.roles?.includes('registrar'));
    const registrarName = registrarEntity?.vcardArray?.[1]?.find(
      (field) => field[0] === 'fn' && typeof field[3] === 'string',
    )?.[3];
    const registrar = typeof registrarName === 'string'
      ? registrarName.trim()
      : registrarEntity?.handle?.trim() || null;

    return { registrar, domainAgeDays };
  }

  private async checkReputation(domain: string): Promise<ReputationSignal> {
    const apiKey = this.configService.get<string>('VIRUS_TOTAL_API_KEY')?.trim();
    if (!apiKey) throw new ServiceUnavailableException('VirusTotal key is not configured');

    const response = await fetch(
      `https://www.virustotal.com/api/v3/domains/${encodeURIComponent(domain)}`,
      {
        headers: { 'x-apikey': apiKey, accept: 'application/json' },
        signal: AbortSignal.timeout(this.sourceTimeoutMs),
      },
    );

    if (!response.ok) {
      throw new Error(`VirusTotal responded with HTTP ${response.status}`);
    }

    const payload = await response.json() as {
      data?: { attributes?: { last_analysis_stats?: Record<string, unknown> } };
    };
    const stats = payload.data?.attributes?.last_analysis_stats;
    if (!stats) throw new Error('VirusTotal response has no analysis stats');

    return {
      maliciousCount: this.toNonNegativeInteger(stats.malicious),
      harmlessCount: this.toNonNegativeInteger(stats.harmless),
    };
  }

  private async withTimeout<T>(promise: Promise<T>, source: string): Promise<T> {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeout = setTimeout(
        () => reject(new Error(`${source} timed out after ${this.sourceTimeoutMs}ms`)),
        this.sourceTimeoutMs,
      );
    });

    try {
      return await Promise.race([promise, timeoutPromise]);
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  }

  private sourceState<T>(result: PromiseSettledResult<T>): SourceState {
    return result.status === 'fulfilled' ? 'ready' : 'unavailable';
  }

  private logSourceFailure<T>(domain: string, source: string, result: PromiseSettledResult<T>) {
    if (result.status === 'rejected') {
      const message = result.reason instanceof Error ? result.reason.message : 'unknown error';
      this.logger.warn(`${source} unavailable for ${domain}: ${message}`);
    }
  }

  private toNonNegativeInteger(value: unknown): number {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0) {
      throw new Error('VirusTotal returned invalid analysis stats');
    }
    return Math.trunc(parsed);
  }
}
