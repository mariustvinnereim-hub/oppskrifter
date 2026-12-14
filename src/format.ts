import { normalizeUnit, UNIT_WORDS } from './units'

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

const UNICODE_FRACTIONS: Record<string, number> = { '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75, '⅛': 0.125 }

/** Split "2 ½ dl lettmelk" into amount, unit and name. */
export function parseIngredientLine(line: string): { amount: number | null; unit: string; name: string } {
  let rest = line.trim().replace(/\s+/g, ' ')
  let amount: number | null = null
  const mixed = rest.match(/^(\d+)\s+(\d+)\/(\d+)(?=\s|$)/)
  const num = mixed ? null : rest.match(/^(\d+(?:[.,]\d+)?)?\s*([½⅓⅔¼¾⅛])?(?:\s*(?:-|–)\s*\d+(?:[.,]\d+)?)?(?:\s*\/\s*(\d+))?/)
  if (mixed) {
    amount = Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3])
    rest = rest.slice(mixed[0].length).trim()
  } else if (num && (num[1] || num[2])) {
    let n = num[1] ? Number(num[1].replace(',', '.')) : 0
    if (num[3] && num[1]) n = n / Number(num[3])
    if (num[2]) n += UNICODE_FRACTIONS[num[2]]
    amount = n
    rest = rest.slice(num[0].length).trim()
  }
  let unit = ''
  if (amount !== null) {
    const lower = rest.toLowerCase()
    const word = UNIT_WORDS.find((w) => lower.startsWith(w) && /^\.?(\s|$)/.test(lower.slice(w.length)))
    if (word) {
      unit = normalizeUnit(word)
      rest = rest.slice(word.length).replace(/^\./, '').trim()
    }
  }
  return { amount, unit, name: rest }
}

export function formatMinutes(min: number | null | undefined): string {
  if (!min) return ''
  const h = Math.floor(min / 60)
  const m = min % 60
  return h ? (m ? `${h} t ${m} min` : `${h} t`) : `${m} min`
}
