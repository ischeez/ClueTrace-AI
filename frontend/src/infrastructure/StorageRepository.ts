export class StorageRepository<T> {
  constructor(private readonly key: string, private readonly fallback: T) {}

  get(): T {
    try {
      const value = localStorage.getItem(this.key)
      return value ? JSON.parse(value) as T : this.fallback
    } catch {
      return this.fallback
    }
  }

  set(value: T): void {
    try {
      localStorage.setItem(this.key, JSON.stringify(value))
    } catch {
      // Storage can be disabled or full in hardened browsers. The app must keep working.
    }
  }

  clear(): void {
    try {
      localStorage.removeItem(this.key)
    } catch {
      // Ignore browser storage failures.
    }
  }
}
