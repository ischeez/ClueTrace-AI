import {
  Bot,
  Check,
  Clock3,
  Database,
  Fingerprint,
  Globe2,
  Server,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from 'lucide-react'
import type { ScanAnalysis, ScanResult, SourceState } from '../domain/types'
import type { Translation } from '../i18n/translations'
import { RiskBadge } from './RiskBadge'

type ScanResultPanelProps = {
  result: ScanResult
  t: Translation
  onClose: () => void
}

type EvidenceCardProps = {
  title: string
  subtitle: string
  value: string
  state: SourceState
  icon: typeof Server
}

export function ScanResultPanel({ result, t, onClose }: ScanResultPanelProps) {
  const company = result.company
  const score = normalizeScore(company.riskScore)
  const level = company.riskLevel ?? null
  const age = typeof company.domainAgeDays === 'number' ? company.domainAgeDays : null
  const analysis = result.analysis
  const readySources = getReadySources(analysis)
  const headline = getRiskHeadline(level, t)
  const verdictParagraphs = result.aiVerdict?.split(/\n{2,}/).filter(Boolean) ?? []
  const sourceLabel = (state?: SourceState) => state === 'ready' ? t.sourceReady : t.sourceUnavailable

  return (
    <div className="result-backdrop">
      <section className="result-panel" role="dialog" aria-modal="true" aria-labelledby="result-domain">
        <header className="result-header">
          <div>
            <div className="result-kicker"><span />{t.analysisComplete}</div>
            <h2 id="result-domain">{company.domain}</h2>
            <p>{t.generatedNow}</p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label={t.close}><X size={20} /></button>
        </header>

        <div className="result-hero">
          <ScoreRing score={score} level={level} t={t} />
          <div className="risk-summary">
            <p className="eyebrow">{t.riskScore}</p>
            <div><h3>{headline}</h3>{level && <RiskBadge level={level} t={t} />}</div>
            <p>{!analysis ? t.incompleteData : level === 'LOW' ? t.lowSummary : t.riskSummary}</p>
          </div>
          {analysis && <ConfidenceTile analysis={analysis} t={t} />}
        </div>

        <div className="report-metrics">
          <MetricTile icon={Fingerprint} label={t.riskScore} value={score === null ? t.noData : `${score}/100`} caption={level ?? t.noData} />
          <MetricTile icon={ShieldCheck} label={t.checkedSources} value={`${readySources}/3`} caption={analysis ? t.evidence : t.sourcesPending} />
          <MetricTile icon={Bot} label={t.aiModel} value={analysis?.aiProvider === 'gemini' ? 'Gemini' : t.aiFallback} caption="OSINT + AI" />
        </div>

        <div className="intel-grid">
          <div className="intel-card"><span><Globe2 />{t.ip}</span><strong>{company.ip || t.noData}</strong><small>{t.infrastructure}</small></div>
          <div className="intel-card"><span><Database />{t.registrar}</span><strong>{company.registrar || t.noData}</strong><small>RDAP</small></div>
          <div className="intel-card"><span><Clock3 />{t.domainAge}</span><strong>{formatDomainAge(age, t)}</strong><small>{age === null ? t.sourceUnavailable : age > 365 ? t.established : t.recent}</small></div>
        </div>

        <section className="evidence-section">
          <div className="evidence-heading">
            <div><p className="eyebrow">OSINT / Evidence</p><h3>{t.evidence}</h3></div>
            <span>{readySources}/3</span>
          </div>
          <div className="evidence-grid">
            <EvidenceCard icon={Server} title="DNS" subtitle={sourceLabel(analysis?.sources.dns)} value={company.ip || t.noData} state={analysis?.sources.dns ?? 'unavailable'} />
            <EvidenceCard icon={Fingerprint} title="RDAP" subtitle={sourceLabel(analysis?.sources.whois)} value={age === null ? t.noData : `${age} ${t.days}`} state={analysis?.sources.whois ?? 'unavailable'} />
            <EvidenceCard icon={ShieldCheck} title="VirusTotal" subtitle={sourceLabel(analysis?.sources.reputation)} value={`${analysis?.maliciousCount ?? 0} / ${analysis?.harmlessCount ?? 0}`} state={analysis?.sources.reputation ?? 'unavailable'} />
            <EvidenceCard icon={Bot} title={t.aiModel} subtitle={analysis?.aiProvider === 'gemini' ? 'Gemini 3.5 Flash' : t.aiFallback} value="AI" state={analysis ? 'ready' : 'unavailable'} />
          </div>
        </section>

        <div className="verdict-card">
          <div><span><Sparkles size={18} />{t.aiVerdict}</span><b>{analysis?.aiProvider === 'gemini' ? 'GEMINI' : 'CLUE ENGINE'}</b></div>
          <div className="verdict-copy">{verdictParagraphs.length ? verdictParagraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>) : <p>{t.incompleteData}</p>}</div>
        </div>

        <footer className="result-footer">
          <span><Check />{t.checkedSources}: {readySources}/3</span>
          <span><ShieldCheck />{t.encrypted}</span>
          <span><Zap />OSINT + AI</span>
        </footer>
      </section>
    </div>
  )
}

function ScoreRing({ score, level, t }: { score: number | null; level: string | null; t: Translation }) {
  const ring = 2 * Math.PI * 52
  const offset = score === null ? ring : ring * (1 - score / 100)

  return (
    <div className={`score-ring ${level ? `score-${level.toLowerCase()}` : 'score-unknown'}`}>
      <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" className="ring-track" /><circle cx="60" cy="60" r="52" className="ring-value" style={{ strokeDasharray: ring, strokeDashoffset: offset }} /></svg>
      <div><strong>{score ?? t.noData}</strong><span>/ 100</span></div>
    </div>
  )
}

function ConfidenceTile({ analysis, t }: { analysis: ScanAnalysis; t: Translation }) {
  return (
    <div className="confidence-tile">
      <span>{t.confidence}</span>
      <strong>{analysis.confidence}%</strong>
      <i><b style={{ width: `${analysis.confidence}%` }} /></i>
    </div>
  )
}

function MetricTile({ icon: Icon, label, value, caption }: { icon: typeof Fingerprint; label: string; value: string; caption: string }) {
  return (
    <div className="metric-tile">
      <span><Icon size={17} />{label}</span>
      <strong>{value}</strong>
      <small>{caption}</small>
    </div>
  )
}

function EvidenceCard({ icon: Icon, title, subtitle, value, state }: EvidenceCardProps) {
  return (
    <div className={`evidence-card state-${state}`}>
      <span><Icon /></span>
      <div><strong>{title}</strong><small>{subtitle}</small></div>
      <b>{value}</b>
    </div>
  )
}

function normalizeScore(score?: number) {
  return typeof score === 'number' && Number.isFinite(score)
    ? Math.min(100, Math.max(0, Math.round(score)))
    : null
}

function getReadySources(analysis?: ScanAnalysis) {
  return analysis ? Object.values(analysis.sources).filter((state) => state === 'ready').length : 0
}

function getRiskHeadline(level: string | null, t: Translation) {
  if (!level) return t.incompleteData
  if (level === 'LOW') return t.trusted
  if (level === 'MEDIUM') return t.review
  return t.elevated
}

function formatDomainAge(age: number | null, t: Translation) {
  if (age === null) return t.noData
  return age > 365 ? `${(age / 365).toFixed(1)} ${t.years}` : `${age} ${t.days}`
}
