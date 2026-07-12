import type { RiskLevel } from '../domain/types'
import type { Translation } from '../i18n/translations'

export function riskLabel(level: RiskLevel, t: Translation) {
  return { LOW: t.low, MEDIUM: t.medium, HIGH: t.high, CRITICAL: t.critical }[level]
}

export function RiskBadge({ level, t }: { level: RiskLevel; t: Translation }) {
  return <span className={`risk-badge risk-${level.toLowerCase()}`}><i />{riskLabel(level, t)}</span>
}
