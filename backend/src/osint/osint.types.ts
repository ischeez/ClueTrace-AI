import type { RiskLevel } from '@prisma/client';

export type SourceState = 'ready' | 'unavailable';
export type AiProvider = 'gemini' | 'fallback';

export interface WhoisSignal {
  registrar: string | null;
  domainAgeDays: number | null;
}

export interface ReputationSignal {
  maliciousCount: number | null;
  harmlessCount: number | null;
}

export interface RiskAssessment {
  riskScore: number;
  riskLevel: RiskLevel;
  confidence: number;
}

export interface VerdictInput extends RiskAssessment {
  domain: string;
  ipAddress: string | null;
  registrar: string | null;
  domainAgeDays: number | null;
  maliciousCount: number | null;
  harmlessCount: number | null;
  sources: {
    dns: SourceState;
    whois: SourceState;
    reputation: SourceState;
  };
}

export interface VerdictResult {
  text: string;
  provider: AiProvider;
}
