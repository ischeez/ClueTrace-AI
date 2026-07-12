import type { ScanResult, UserProfile } from '../domain/types'
import { ApiResponseParser } from './ApiResponseParser'

export type ApiErrorCode =
  | 'unauthorized'
  | 'bad-request'
  | 'timeout'
  | 'network'
  | 'unavailable'
  | 'server'
  | 'invalid-response'

export class ApiError extends Error {
  constructor(
    public readonly code: ApiErrorCode,
    public readonly status?: number,
    public readonly detail?: string,
  ) {
    super(code)
    this.name = 'ApiError'
  }
}

export class ApiClient {
  private readonly baseUrl: string

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '')
  }

  getProfile(apiKey: string): Promise<UserProfile> {
    return this.request('/auth/profile', apiKey, ApiResponseParser.profile)
  }

  scanDomain(domain: string, apiKey: string): Promise<ScanResult> {
    return this.request(
      `/osint/quick-check?domain=${encodeURIComponent(domain)}`,
      apiKey,
      ApiResponseParser.scan,
    )
  }

  private async request<T>(path: string, apiKey: string, parse: (value: unknown) => T): Promise<T> {
    const normalizedKey = apiKey.trim()
    if (!normalizedKey) throw new ApiError('unauthorized', 401)

    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 45_000)
    let response: Response

    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method: 'GET',
        headers: { Accept: 'application/json', 'x-api-key': normalizedKey },
        cache: 'no-store',
        credentials: 'omit',
        signal: controller.signal,
      })
    } catch (error) {
      if (controller.signal.aborted) throw new ApiError('timeout')
      throw new ApiError('network', undefined, error instanceof Error ? error.message : undefined)
    } finally {
      window.clearTimeout(timeout)
    }

    let payload: unknown
    try {
      payload = await response.json()
    } catch {
      if (response.ok) throw new ApiError('invalid-response', response.status)
    }

    if (!response.ok) {
      const detail = isMessagePayload(payload) ? payload.message : undefined
      if (response.status === 400) throw new ApiError('bad-request', response.status, detail)
      if (response.status === 401) throw new ApiError('unauthorized', response.status, detail)
      if ([502, 503, 504].includes(response.status)) throw new ApiError('unavailable', response.status, detail)
      throw new ApiError('server', response.status, detail)
    }

    try {
      return parse(payload)
    } catch (error) {
      throw new ApiError('invalid-response', response.status, error instanceof Error ? error.message : undefined)
    }
  }
}

function isMessagePayload(value: unknown): value is { message: string } {
  return Boolean(value) && typeof value === 'object' && typeof (value as { message?: unknown }).message === 'string'
}
