import { useEffect, useMemo, useState } from 'react'
import type { Locale, Preferences, StoredScan, UserProfile } from '../domain/types'
import { ApiClient } from '../infrastructure/ApiClient'
import { ApiResponseParser } from '../infrastructure/ApiResponseParser'
import { StorageRepository } from '../infrastructure/StorageRepository'
import { translations } from '../i18n/translations'

const preferencesStore = new StorageRepository<Preferences>('cluetrace_preferences', {
  locale: 'ru',
})
const keyStore = new StorageRepository<string>('cluetrace_api_key', '')
const historyStore = new StorageRepository<unknown>('cluetrace_scan_history', [])

export function useAppController() {
  const initial = preferencesStore.get()
  const [locale, setLocaleState] = useState<Locale>(initial.locale === 'en' ? 'en' : 'ru')
  const [apiKey, setApiKeyState] = useState(keyStore.get())
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [history, setHistory] = useState<StoredScan[]>(() => ApiResponseParser.storedScans(historyStore.get()))
  const api = useMemo(() => new ApiClient(import.meta.env.VITE_API_URL || '/api'), [])
  const t = translations[locale]

  useEffect(() => {
    document.documentElement.lang = locale
    preferencesStore.set({ locale })
  }, [locale])

  useEffect(() => {
    if (!apiKey) return
    api.getProfile(apiKey).then(setProfile).catch(() => setProfile(null))
  }, [api, apiKey])

  const connect = async (key: string) => {
    const user = await api.getProfile(key)
    keyStore.set(key)
    setApiKeyState(key)
    setProfile(user)
    return user
  }
  const disconnect = () => { keyStore.clear(); setApiKeyState(''); setProfile(null) }
  const addScan = (scan: StoredScan) => {
    const next = [scan, ...history.filter((item) => item.id !== scan.id)].slice(0, 50)
    setHistory(next)
    historyStore.set(next)
  }
  const clearHistory = () => { setHistory([]); historyStore.set([]) }
  const setLocale = (value: Locale) => setLocaleState(value)
  return { locale, apiKey, profile, history, api, t, setLocale, connect, disconnect, addScan, clearHistory }
}
