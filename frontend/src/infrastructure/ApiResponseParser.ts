import type {
  AiProvider,
  RiskLevel,
  ScanAnalysis,
  ScanResult,
  SourceState,
  StoredScan,
  UserProfile,
} from '../domain/types'

const riskLevels = new Set<RiskLevel>(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'])
const sourceStates = new Set<SourceState>(['ready', 'unavailable'])
const aiProviders = new Set<AiProvider>(['gemini', 'fallback'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function nullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

export class ApiResponseParser {
  static profile(value: unknown): UserProfile {
    if (!isRecord(value) || typeof value.id !== 'string') throw new Error('Invalid profile response')
    if (!['FREE', 'PRO', 'ADMIN'].includes(String(value.role))) throw new Error('Invalid profile role')

    return {
      id: value.id,
      username: typeof value.username === 'string' ? value.username : null,
      role: value.role as UserProfile['role'],
      createdAt: typeof value.createdAt === 'string' ? value.createdAt : undefined,
    }
  }

  static scan(value: unknown): ScanResult {
    if (!isRecord(value)) throw new Error('Invalid scan response')
    const company = isRecord(value.company) ? value.company : value
    if (typeof company.domain !== 'string') throw new Error('Invalid scan domain')
    if (typeof company.riskScore !== 'number' || !Number.isFinite(company.riskScore)) {
      throw new Error('Invalid risk score')
    }
    if (!riskLevels.has(company.riskLevel as RiskLevel)) throw new Error('Invalid risk level')

    return {
      id: typeof value.id === 'string' ? value.id : undefined,
      aiVerdict: typeof value.aiVerdict === 'string' ? value.aiVerdict : null,
      scannedAt: typeof value.scannedAt === 'string' ? value.scannedAt : undefined,
      company: {
        domain: company.domain,
        ip: typeof company.ip === 'string' ? company.ip : null,
        registrar: typeof company.registrar === 'string' ? company.registrar : null,
        domainAgeDays: nullableNumber(company.domainAgeDays),
        riskScore: Math.min(100, Math.max(0, Math.round(company.riskScore))),
        riskLevel: company.riskLevel as RiskLevel,
        updatedAt: typeof company.updatedAt === 'string' ? company.updatedAt : undefined,
      },
      analysis: ApiResponseParser.analysis(value.analysis),
    }
  }

  static storedScans(value: unknown): StoredScan[] {
    if (!Array.isArray(value)) return []
    const scans: StoredScan[] = []
    for (const item of value) {
      if (!isRecord(item) || typeof item.savedAt !== 'string') continue
      try {
        scans.push({ ...this.scan(item), savedAt: item.savedAt })
      } catch {
        // Ignore stale or corrupted local entries instead of breaking the dashboard.
      }
    }
    return scans.slice(0, 50)
  }

  private static analysis(value: unknown): ScanAnalysis | undefined {
    if (!isRecord(value) || !isRecord(value.sources)) return undefined
    const sources = value.sources
    const dns = sources.dns as SourceState
    const whois = sources.whois as SourceState
    const reputation = sources.reputation as SourceState
    const aiProvider = value.aiProvider as AiProvider
    if (![dns, whois, reputation].every((state) => sourceStates.has(state))) return undefined
    if (!aiProviders.has(aiProvider)) return undefined

    return {
      maliciousCount: nullableNumber(value.maliciousCount),
      harmlessCount: nullableNumber(value.harmlessCount),
      confidence: Math.min(100, Math.max(0, Math.round(nullableNumber(value.confidence) ?? 0))),
      aiProvider,
      sources: { dns, whois, reputation },
    }
  }
}
