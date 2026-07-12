export type Locale = 'ru' | 'en'
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
export type SourceState = 'ready' | 'unavailable'
export type AiProvider = 'gemini' | 'fallback'

export interface UserProfile {
  id: string
  username?: string | null
  role: 'FREE' | 'PRO' | 'ADMIN'
  createdAt?: string
}

export interface Company {
  domain: string
  ip?: string | null
  riskScore?: number
  riskLevel?: RiskLevel
  registrar?: string | null
  domainAgeDays?: number | null
  updatedAt?: string
}

export interface ScanAnalysis {
  maliciousCount: number | null
  harmlessCount: number | null
  confidence: number
  aiProvider: AiProvider
  sources: {
    dns: SourceState
    whois: SourceState
    reputation: SourceState
  }
}

export interface ScanResult {
  id?: string
  aiVerdict?: string | null
  scannedAt?: string
  company: Company
  analysis?: ScanAnalysis
}

export interface StoredScan extends ScanResult {
  savedAt: string
}

export interface Preferences {
  locale: Locale
}
