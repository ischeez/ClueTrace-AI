import { FormEvent, useState } from 'react'
import { AlertTriangle, ArrowRight, KeyRound, LockKeyhole, Unplug, X } from 'lucide-react'
import { ApiError } from '../infrastructure/ApiClient'
import type { Translation } from '../i18n/translations'

interface Props {
  t: Translation
  connected: boolean
  onConnect: (key: string) => Promise<unknown>
  onDisconnect: () => void
  onClose: () => void
}

export function ApiConnectionModal({ t, connected, onConnect, onDisconnect, onClose }: Props) {
  const [key, setKey] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<{ message: string; status?: number } | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!key.trim()) return
    setLoading(true)
    setError(null)
    try {
      await onConnect(key.trim())
      onClose()
    } catch (reason) {
      const apiError = reason instanceof ApiError ? reason : new ApiError('server')
      const code = apiError.code
      const message = code === 'unauthorized'
        ? t.apiInvalid
        : ['network', 'unavailable', 'timeout'].includes(code)
          ? t.apiNetwork
          : t.apiServer
      setError({ message, status: apiError.status })
    } finally {
      setLoading(false)
    }
  }

  const disconnect = () => { onDisconnect(); onClose() }

  return <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
    <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="connection-title" onMouseDown={(event) => event.stopPropagation()}>
      <button className="icon-button modal-close" onClick={onClose} aria-label={t.close}><X size={18} /></button>
      <div className="modal-icon"><KeyRound size={21} /></div>
      <p className="eyebrow">{t.apiModalEyebrow}</p>
      <h2 id="connection-title">{t.apiModalTitle}</h2>
      <p className="modal-copy">{t.apiModalCopy}</p>
      {connected ? <div className="connected-state">
        <div className="connection-check"><span><KeyRound size={18} /></span><div><strong>{t.connected}</strong><small>{t.profileConnected}</small></div></div>
        <button className="danger-button" onClick={disconnect}><Unplug size={16} />{t.disconnect}</button>
      </div> : <form onSubmit={submit}>
        <label htmlFor="apiKey">{t.apiKey}</label>
        <div className={`key-input ${error ? 'invalid' : ''}`}><LockKeyhole size={17} /><input id="apiKey" type="password" autoComplete="off" value={key} onChange={(event) => { setKey(event.target.value); setError(null) }} placeholder={t.apiKeyPlaceholder} /></div>
        {error && <div className="form-error" role="alert"><AlertTriangle size={17} /><div><strong>{t.apiErrorTitle}</strong><span>{error.message}</span>{error.status && <small>{t.apiErrorStatus}: HTTP {error.status}</small>}</div></div>}
        <div className="modal-actions"><button type="button" className="text-button" onClick={onClose}>{t.cancel}</button><button className="primary-button" disabled={loading || !key.trim()}>{loading ? t.checking : t.connect}{!loading && <ArrowRight size={16} />}</button></div>
      </form>}
    </section>
  </div>
}
