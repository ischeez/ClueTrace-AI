import { FormEvent, useEffect, useMemo, useState } from 'react'
import {
  Activity, ArrowRight, Building2, Clock3,
  Fingerprint, Globe2, History, KeyRound, Languages, LayoutDashboard, LockKeyhole,
  Menu, Network, Radar, Search, Server, Settings, ShieldAlert, ShieldCheck,
  Sparkles, Trash2, X, Zap,
} from 'lucide-react'
import { ApiConnectionModal } from './components/ApiConnectionModal'
import { Brand } from './components/Brand'
import { RiskBadge } from './components/RiskBadge'
import { ScanResultPanel } from './components/ScanResultPanel'
import { DomainValidator } from './domain/DomainValidator'
import type { RiskLevel, ScanResult, StoredScan } from './domain/types'
import { ApiError } from './infrastructure/ApiClient'
import { useAppController } from './hooks/useAppController'

type NavKey = 'overview' | 'intelligence' | 'companies' | 'history' | 'settings'

function StatCard({ label, value, detail, icon: Icon, accent }: { label: string; value: string; detail: string; icon: typeof Activity; accent?: boolean }) {
  return <article className={`stat-card ${accent ? 'accent-stat' : ''}`}><div className="stat-top"><span>{label}</span><Icon size={17} /></div><div className="stat-value">{value}</div><div className="stat-foot"><span>{detail}</span></div></article>
}

function App() {
  const controller = useAppController()
  const { t, locale, apiKey, profile, history } = controller
  const [activeNav, setActiveNav] = useState<NavKey>('overview')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [showConnection, setShowConnection] = useState(false)
  const [domain, setDomain] = useState('')
  const [domainError, setDomainError] = useState('')
  const [isScanning, setIsScanning] = useState(false)
  const [scanStep, setScanStep] = useState(0)
  const [result, setResult] = useState<ScanResult | null>(null)

  const labels: Record<NavKey, string> = { overview: t.overview, intelligence: t.intelligence, companies: t.companies, history: t.history, settings: t.settings }
  const navItems = [
    { key: 'overview' as const, label: t.overview, icon: LayoutDashboard },
    { key: 'intelligence' as const, label: t.intelligence, icon: Radar },
    { key: 'companies' as const, label: t.companies, icon: Building2 },
    { key: 'history' as const, label: t.history, icon: History },
  ]

  const metrics = useMemo(() => {
    const risky = history.filter((item) => ['HIGH', 'CRITICAL'].includes(item.company.riskLevel || '')).length
    const unique = new Set(history.map((item) => item.company.domain)).size
    const latest = history[0]?.savedAt ? new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(new Date(history[0].savedAt)) : t.noData
    const risks: Record<RiskLevel, number> = { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 }
    history.forEach((item) => { risks[item.company.riskLevel || 'LOW'] += 1 })
    return { risky, unique, latest, risks }
  }, [history, locale, t.noData])

  useEffect(() => {
    if (!isScanning) return
    setScanStep(0)
    const timer = window.setInterval(() => setScanStep((step) => Math.min(step + 1, t.steps.length - 1)), 700)
    return () => window.clearInterval(timer)
  }, [isScanning, t.steps.length])

  const selectNav = (key: NavKey) => { setActiveNav(key); setSidebarOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }

  const runScan = async (event: FormEvent) => {
    event.preventDefault()
    setDomainError('')
    if (!DomainValidator.isValid(domain)) { setDomainError(t.invalidDomain); return }
    if (!apiKey) { setDomainError(t.apiRequired); setShowConnection(true); return }
    const cleanDomain = DomainValidator.normalize(domain)
    setIsScanning(true)
    try {
      const scan = await controller.api.scanDomain(cleanDomain, apiKey)
      const stored: StoredScan = { ...scan, savedAt: new Date().toISOString() }
      setResult(scan)
      setDomain(cleanDomain)
      controller.addScan(stored)
    } catch (reason) {
      const code = reason instanceof ApiError ? reason.code : 'server'
      if (code === 'unauthorized') { controller.disconnect(); setDomainError(t.apiInvalid); setShowConnection(true) }
      else if (code === 'bad-request') setDomainError(reason instanceof ApiError && reason.detail ? reason.detail : t.scanBadRequest)
      else if (code === 'timeout') setDomainError(t.scanTimeout)
      else if (code === 'network' || code === 'unavailable') setDomainError(t.scanNetwork)
      else setDomainError(t.scanFailed)
    } finally { setIsScanning(false) }
  }

  const HistoryPanel = ({ full = false }: { full?: boolean }) => <article className={`panel findings-panel ${full ? 'full-panel' : ''}`}>
    <div className="panel-header"><div><p className="eyebrow">{t.liveIntel}</p><h2>{t.recentFindings}</h2></div>{history.length > 0 && <button className="outline-button" onClick={controller.clearHistory}><Trash2 size={13} />{t.clearHistory}</button>}</div>
    {history.length === 0 ? <div className="empty-state"><div><History size={21} /></div><strong>{t.emptyHistory}</strong><p>{t.emptyHistoryCopy}</p></div> : <div className="finding-list">{history.slice(0, full ? 50 : 5).map((item, index) => {
      const level = item.company.riskLevel || 'LOW'
      const date = new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(item.savedAt))
      return <button className="finding-row" key={item.id || `${item.company.domain}-${index}`} onClick={() => setResult(item)}>
        <div className={`company-icon risk-bg-${level.toLowerCase()}`}>{item.company.domain.slice(0, 2).toUpperCase()}</div>
        <div className="company-detail"><strong>{item.company.domain}</strong><span>{item.company.ip || t.unknown}</span></div>
        <div className="finding-type"><span>{date}</span><small>{item.company.registrar || 'RDAP'}</small></div>
        <RiskBadge level={level} t={t} /><div className="mini-score"><i style={{ width: `${item.company.riskScore || 0}%` }} /><b>{item.company.riskScore || 0}</b></div><ArrowRight size={16} />
      </button>
    })}</div>}
  </article>

  const RiskPanel = () => {
    const total = Math.max(history.length, 1)
    return <article className="panel signal-panel"><div className="panel-header"><div><p className="eyebrow">{t.signalNetwork}</p><h2>{t.exposure}</h2></div><span className="panel-count">{history.length}</span></div>
      <div className={`risk-orbit ${history.length ? '' : 'orbit-empty'}`}><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="orbit-core"><Fingerprint size={24} /><span>{history.length}</span></div>{history.length > 0 && <><i className="orbit-node node-a" /><i className="orbit-node node-b" /><i className="orbit-node node-c" /></>}</div>
      <div className="distribution-list">{(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as RiskLevel[]).map((level) => <div key={level}><span><i className={`dot-${level.toLowerCase()}`} />{{ LOW: t.low, MEDIUM: t.medium, HIGH: t.high, CRITICAL: t.critical }[level]}</span><div><i style={{ width: `${metrics.risks[level] / total * 100}%` }} /></div><b>{metrics.risks[level]}</b></div>)}</div>
    </article>
  }

  const SourcesPanel = () => {
    const analysis = history[0]?.analysis
    const readyCount = analysis
      ? Object.values(analysis.sources).filter((state) => state === 'ready').length
      : 0
    const readiness = !apiKey || !profile ? 0 : analysis ? Math.round(((readyCount + 1) / 4) * 100) : 25
    const stateText = (state?: 'ready' | 'unavailable') => state === 'ready'
      ? t.sourceReady
      : state === 'unavailable'
        ? t.sourceUnavailable
        : t.waiting
    const itemClass = (state?: 'ready' | 'unavailable') => `source-item source-${state ?? 'pending'}`

    return <article className="panel sources-panel">
      <div className="panel-header"><div><p className="eyebrow">{t.infrastructure}</p><h2>{t.sources}</h2></div><span className={`healthy ${analysis ? '' : 'pending'}`}><i />{analysis ? t.healthy : t.waiting}</span></div>
      <div className="source-list">
        <div className={itemClass(analysis?.sources.whois)}><span><Globe2 /></span><p><strong>{t.whois}</strong><small>{t.whoisSub}</small></p><em>{stateText(analysis?.sources.whois)}</em></div>
        <div className={itemClass(analysis?.sources.reputation)}><span><ShieldCheck /></span><p><strong>{t.reputation}</strong><small>{t.reputationSub}</small></p><em>{stateText(analysis?.sources.reputation)}</em></div>
        <div className={itemClass(analysis?.sources.dns)}><span><Network /></span><p><strong>{t.dns}</strong><small>{t.dnsSub}</small></p><em>{stateText(analysis?.sources.dns)}</em></div>
        <div className={itemClass(analysis ? 'ready' : undefined)}><span className="ai"><Sparkles /></span><p><strong>{t.ai}</strong><small>{analysis?.aiProvider === 'gemini' ? 'Gemini 3.5 Flash' : analysis ? t.aiFallback : t.aiSub}</small></p><em>{analysis ? stateText('ready') : t.waiting}</em></div>
      </div>
      <div className="integration-status"><div><span>{t.integrationReady}</span><strong>{readiness}%</strong></div><div className="readiness-track"><i style={{ width: `${readiness}%` }} /></div><small>{analysis ? `${t.confidence}: ${analysis.confidence}%` : apiKey && profile ? t.sourcesPending : t.apiNotConnected}</small></div>
    </article>
  }

  const Hero = () => <section className="hero-section">
    <div className="hero-layout">
      <div className="hero-copy"><div className="eyebrow"><span />{t.heroEyebrow}</div><h1>{t.heroTitleA}<br />{t.heroTitleB} <em>{t.heroAccent}</em></h1><p>{t.heroCopy}</p></div>
      <aside className="pipeline-card" aria-label={t.pipelineTitle}>
        <div className="pipeline-head"><span><Radar size={18} /></span><div><strong>{t.pipelineTitle}</strong><small>{t.pipelineLive}</small></div></div>
        <p>{t.pipelineCopy}</p>
        <ol>{t.pipelineSteps.map((step, index) => <li key={step}><span>{String(index + 1).padStart(2, '0')}</span><strong>{step}</strong><i /></li>)}</ol>
      </aside>
    </div>
    <form className={`scan-bar ${domainError ? 'has-error' : ''}`} onSubmit={runScan}><div className="scan-input">{isScanning ? <div className="spinner" /> : <Search size={20} />}<input value={domain} onChange={(event) => { setDomain(event.target.value); setDomainError('') }} placeholder={t.domainPlaceholder} disabled={isScanning} aria-label={t.domainPlaceholder} aria-invalid={Boolean(domainError)} aria-describedby={domainError ? 'scan-error' : undefined} autoCapitalize="none" autoCorrect="off" inputMode="url" /></div><button className="analyze-button" disabled={isScanning}>{isScanning ? t.analyzing : t.analyze}{!isScanning && <ArrowRight size={17} />}</button>{isScanning && <i className="scan-progress" style={{ width: `${(scanStep + 1) * 25}%` }} />}</form>
    <div className="search-meta"><span><ShieldCheck size={14} />{t.passive}</span>{isScanning && <strong>{t.steps[scanStep]}…</strong>}</div>
    {domainError && <div className="scan-alert" id="scan-error" role="alert"><ShieldAlert size={17} /><span>{domainError}</span><button type="button" onClick={() => setDomainError('')} aria-label={t.close}><X size={15} /></button></div>}
  </section>

  const SettingsPage = () => <section className="settings-page">
    <div className="settings-heading"><div><p className="eyebrow">{t.manage}</p><h1>{t.settings}</h1><p>{t.settingsIntro}</p></div><span className={`settings-status ${profile ? '' : 'offline'}`}><i />{profile ? t.connected : t.apiNotConnected}</span></div>
    <div className="settings-bento">
      <article className="panel settings-feature language-feature"><div className="feature-top"><span className="feature-icon"><Languages /></span><span className="feature-index">01</span></div><div className="feature-copy"><h2>{t.languageTitle}</h2><p>{t.languageCopy}</p></div><div className="language-options"><button className={locale === 'ru' ? 'active' : ''} onClick={() => controller.setLocale('ru')}><span>RU</span><div><strong>{t.russian}</strong><small>Основной</small></div><i /></button><button className={locale === 'en' ? 'active' : ''} onClick={() => controller.setLocale('en')}><span>EN</span><div><strong>{t.english}</strong><small>International</small></div><i /></button></div><div className="language-orbit" aria-hidden="true"><span>Я</span><span>A</span><span>文</span></div></article>
      <article className="panel settings-feature api-feature"><div className="feature-top"><span className="feature-icon"><KeyRound /></span><span className={`api-state ${apiKey && profile ? 'online' : ''}`}><i />{apiKey && profile ? t.connected : t.apiNotConnected}</span></div><div className="feature-copy"><h2>{t.apiModalTitle}</h2><p>{t.apiSettingsCopy}</p></div><div className="connection-route"><div><span><Globe2 /></span><small>{t.browser}</small></div><i /><div><span><LockKeyhole /></span><small>{t.secureChannel}</small></div><i /><div><span><Server /></span><small>{t.backendApi}</small></div></div><button className="settings-connect" onClick={() => setShowConnection(true)}>{apiKey && profile ? t.connected : t.disconnected}<ArrowRight size={16} /></button></article>
      <article className="panel security-ribbon"><div><ShieldCheck /></div><span><i />{t.privateKey}</span><span><i />{t.realData}</span><span><i />{t.noTracking}</span><b>CLUE / SECURE</b></article>
    </div>
  </section>

  return <div className="app-shell">
    <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}><div className="sidebar-head"><Brand /><button className="mobile-close" onClick={() => setSidebarOpen(false)} aria-label={t.close}><X /></button></div><nav><p className="nav-label">{t.workspace}</p>{navItems.map(({ key, label, icon: Icon }) => <button key={key} className={activeNav === key ? 'active' : ''} onClick={() => selectNav(key)}><Icon size={18} /><span>{label}</span>{key === 'history' && history.length > 0 && <em>{history.length}</em>}</button>)}<p className="nav-label second-label">{t.manage}</p><button onClick={() => setShowConnection(true)}><KeyRound size={18} /><span>{t.apiConnection}</span><i className={apiKey && profile ? 'connection-dot online' : 'connection-dot'} /></button><button className={activeNav === 'settings' ? 'active' : ''} onClick={() => selectNav('settings')}><Settings size={18} /><span>{t.settings}</span></button></nav>
      <div className="upgrade-card"><div><Zap size={16} /></div><strong>{t.productReady}</strong><p>{t.productReadyCopy}</p><button onClick={() => setShowConnection(true)}>{apiKey ? t.connected : t.disconnected}<ArrowRight size={14} /></button></div>
      <div className="user-card"><div className="avatar">{profile?.username?.slice(0, 2).toUpperCase() || 'CT'}</div><p><strong>{profile?.username || 'ClueTrace'}</strong><span>{profile ? ({ FREE: t.free, PRO: t.pro, ADMIN: t.admin }[profile.role]) : t.apiNotConnected}</span></p><span className={`profile-indicator ${profile ? 'online' : ''}`} /></div>
    </aside>

    <main className="main-content"><header className="topbar"><div className="topbar-title"><button className="menu-button" onClick={() => setSidebarOpen(true)} aria-label="Menu"><Menu /></button><div><span>{t.commandCenter}</span><strong>{labels[activeNav]}</strong></div></div><div className="top-actions"><div className={`system-status ${profile ? '' : 'offline'}`}><i />{profile ? t.operational : t.apiNotConnected}</div><div className="locale-switch" aria-label={t.language}><button className={locale === 'ru' ? 'active' : ''} onClick={() => controller.setLocale('ru')}>RU</button><button className={locale === 'en' ? 'active' : ''} onClick={() => controller.setLocale('en')}>EN</button></div><button className={`connect-button ${apiKey && profile ? 'connected' : ''}`} onClick={() => setShowConnection(true)}><KeyRound size={15} /><span>{apiKey && profile ? t.connected : t.disconnected}</span></button></div></header>
      <div className="dashboard">{activeNav === 'settings' ? <SettingsPage /> : <>{(activeNav === 'overview' || activeNav === 'intelligence') && <Hero />}{activeNav === 'overview' && <section className="stats-grid"><StatCard label={t.scans} value={String(history.length)} detail={history.length ? t.liveIntel : t.noData} icon={Fingerprint} /><StatCard label={t.threats} value={String(metrics.risky)} detail={t.high} icon={ShieldAlert} accent /><StatCard label={t.monitored} value={String(metrics.unique)} detail={t.companies} icon={Activity} /><StatCard label={t.response} value={metrics.latest} detail={t.justNow} icon={Clock3} /></section>}
        <section className={`dashboard-grid page-${activeNav}`}>{(activeNav === 'overview' || activeNav === 'history' || activeNav === 'companies') && <HistoryPanel full={activeNav !== 'overview'} />}{(activeNav === 'overview' || activeNav === 'intelligence') && <RiskPanel />}{(activeNav === 'overview' || activeNav === 'intelligence') && <SourcesPanel />}</section></>}
        <footer className="dashboard-footer"><span>© 2026 {t.footer}</span><div><span>{t.security}</span><span>{t.apiDocs}</span><span>{t.status}</span></div><span><LockIcon />{t.privacy}</span></footer>
      </div>
    </main>
    {showConnection && <ApiConnectionModal t={t} connected={Boolean(apiKey && profile)} onConnect={controller.connect} onDisconnect={controller.disconnect} onClose={() => setShowConnection(false)} />}{result && <ScanResultPanel result={result} t={t} onClose={() => setResult(null)} />}{sidebarOpen && <div className="sidebar-scrim" onClick={() => setSidebarOpen(false)} />}
  </div>
}

function LockIcon() { return <KeyRound size={12} /> }
export default App

