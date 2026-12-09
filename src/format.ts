export const MIN_SERVINGS = 1
export const MAX_SERVINGS = 99

export function clampServings(n: number): number {
  if (!Number.isFinite(n)) return 6
  return Math.min(MAX_SERVINGS, Math.max(MIN_SERVINGS, Math.round(n)))
}

/** Parse "1,5", "1.5", "1/2" or "1 1/2" into a number. Empty gives null. */
export function parseAmount(raw: string): number | null {
  const s = raw.trim().replace(',', '.')
  if (!s) return null
  const mixed = s.match(/^(\d+)\s+(\d+)\/(\d+)$/)
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3])
  const frac = s.match(/^(\d+)\/(\d+)$/)
  if (frac) return Number(frac[1]) / Number(frac[2])
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

/** Show amounts with at most 2 decimals, using the locale's decimal sign. */
export function formatAmount(n: number | null, locale: string): string {
  if (n === null) return ''
  const digits = n >= 10 ? 0 : n >= 1 ? 1 : 2
  return new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(n)
}

export function scaleAmount(amount: number | null, from: number, to: number): number | null {
  if (amount === null || from <= 0) return amount
  return (amount * to) / from
}

export function normalizeTag(tag: string): string {
  return tag.trim().toLowerCase().replace(/\s+/g, ' ')
}
