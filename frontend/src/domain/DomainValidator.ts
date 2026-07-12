export class DomainValidator {
  private static readonly hostnamePattern =
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/i

  static normalize(value: string): string {
    const input = value.trim()
    if (!input) return ''

    const candidate = input.startsWith('//')
      ? `https:${input}`
      : /^[a-z][a-z\d+.-]*:\/\//i.test(input)
        ? input
        : `https://${input}`

    try {
      const url = new URL(candidate)
      if (!['http:', 'https:'].includes(url.protocol)) return ''
      return url.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '')
    } catch {
      return ''
    }
  }

  static isValid(value: string): boolean {
    const domain = this.normalize(value)
    return domain.length <= 253 && this.hostnamePattern.test(domain)
  }
}
