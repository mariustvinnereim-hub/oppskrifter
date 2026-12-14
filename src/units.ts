// Units for recipe ingredients: the dropdown choices, mapping of free-text and
// English units to them, and conversion of US/imperial units to metric.

/** Metric units. ss and ts are kept as spoons, never converted. kopp is a Norwegian cup (2.5 dl). */
export const METRIC_UNITS = ['g', 'hg', 'kg', 'ml', 'dl', 'l', 'ss', 'ts', 'kopp'] as const
/** Count units shown first in the dropdown. */
export const COUNT_UNITS = ['stk', 'fedd', 'klype', 'bunt', 'skive', 'pk', 'boks', 'glass', 'beger'] as const
/** Less common count units, under "Flere". */
export const MORE_UNITS = ['dæsj', 'skvett', 'neve', 'kvast', 'blad', 'pose', 'flaske', 'porsjon', 'etter smak'] as const
/** US/imperial units. Picking one converts the amount to metric at once. */
export const IMPERIAL_UNITS = ['lb', 'oz', 'fl oz', 'cup', 'pint', 'quart', 'gallon'] as const

export type ImperialUnit = (typeof IMPERIAL_UNITS)[number]

const KNOWN = new Set<string>([...METRIC_UNITS, ...COUNT_UNITS, ...MORE_UNITS, ...IMPERIAL_UNITS])

/** Other spellings, plurals and English names, mapped to a dropdown unit. */
export const ALIASES: Record<string, string> = {
  // metric
  gram: 'g', gr: 'g', grams: 'g', gramm: 'g', hekto: 'hg', hektogram: 'hg', kilo: 'kg', kilogram: 'kg', kilograms: 'kg',
  milliliter: 'ml', milliliters: 'ml', millilitre: 'ml', millilitres: 'ml', desiliter: 'dl', liter: 'l', litre: 'l', liters: 'l', litres: 'l',
  spiseskje: 'ss', spiseskjeer: 'ss', tbsp: 'ss', tbs: 'ss', tablespoon: 'ss', tablespoons: 'ss',
  teskje: 'ts', teskjeer: 'ts', tsp: 'ts', teaspoon: 'ts', teaspoons: 'ts',
  kopper: 'kopp',
  // count, Norwegian
  stykk: 'stk', stykker: 'stk', klyper: 'klype', bunter: 'bunt', skiver: 'skive', pakke: 'pk', pakker: 'pk', pkt: 'pk',
  bokser: 'boks', poser: 'pose', flasker: 'flaske', never: 'neve', kvaster: 'kvast', porsjoner: 'porsjon',
  'dæsjer': 'dæsj', skvetter: 'skvett',
  // count, English
  piece: 'stk', pieces: 'stk', pc: 'stk', pcs: 'stk', whole: 'stk',
  clove: 'fedd', cloves: 'fedd', pinch: 'klype', pinches: 'klype', bunch: 'bunt', bunches: 'bunt',
  slice: 'skive', slices: 'skive', package: 'pk', packages: 'pk', pack: 'pk', packs: 'pk', packet: 'pk', packets: 'pk',
  can: 'boks', cans: 'boks', tin: 'boks', tins: 'boks', jar: 'glass', jars: 'glass', tub: 'beger', tubs: 'beger',
  dash: 'dæsj', dashes: 'dæsj', splash: 'skvett', handful: 'neve', handfuls: 'neve', sprig: 'kvast', sprigs: 'kvast',
  leaf: 'blad', leaves: 'blad', bag: 'pose', bags: 'pose', bottle: 'flaske', bottles: 'flaske',
  portion: 'porsjon', portions: 'porsjon', serving: 'porsjon', servings: 'porsjon', 'to taste': 'etter smak',
  // imperial
  pound: 'lb', pounds: 'lb', lbs: 'lb', ounce: 'oz', ounces: 'oz',
  'fluid ounce': 'fl oz', 'fluid ounces': 'fl oz', floz: 'fl oz', 'fl. oz': 'fl oz', 'fl.oz': 'fl oz',
  cups: 'cup', c: 'cup', pints: 'pint', pt: 'pint', quarts: 'quart', qt: 'quart', gallons: 'gallon', gal: 'gallon',
}

/** Map a free-text unit to a dropdown unit. Unknown units are returned trimmed, as they were. */
export function normalizeUnit(raw: string): string {
  const s = raw.trim().replace(/\s+/g, ' ')
  const lower = s.toLowerCase().replace(/\.$/, '')
  if (KNOWN.has(lower)) return lower
  return ALIASES[lower] ?? s
}

/** All spellings the ingredient-line parser should recognise as a unit, longest first. */
export const UNIT_WORDS: string[] = [...new Set([...KNOWN, ...Object.keys(ALIASES)])].sort((a, b) => b.length - a.length)

export function isImperial(unit: string): unit is ImperialUnit {
  return (IMPERIAL_UNITS as readonly string[]).includes(unit)
}

/** Grams per dl for dry goods, so cups of these become grams. Source: Matprat. */
const DENSITIES: { g: number; words: RegExp }[] = [
  { g: 55, words: /\b(melis|powdered sugar|icing sugar|confectioners'? sugar)\b/i },
  { g: 90, words: /\b(sukker|sugar)\b/i },
  { g: 55, words: /\b(hvetemel|mel|flour|sammalt)\b/i },
  { g: 85, words: /\b(smør|butter)\b/i },
  { g: 40, words: /\b(havregryn|oats|rolled oats|oatmeal)\b/i },
]

/** Grams per dl for an ingredient name, or null if it is not one of the known dry goods. */
export function densityFor(name: string): number | null {
  const s = name.toLowerCase()
  // Skip liquids that mention a dry good, e.g. "buttermilk" or "sugar syrup".
  if (/\b(buttermilk|syrup|sirup|melk|milk)\b/.test(s)) return null
  for (const d of DENSITIES) if (d.words.test(s)) return d.g
  return null
}

const round = (n: number, step: number) => Math.round(n / step) * step
const round1 = (n: number) => Math.round(n * 10) / 10

function grams(g: number): { amount: number; unit: string } {
  return g >= 1000 ? { amount: round1(g / 1000), unit: 'kg' } : { amount: Math.max(5, round(g, 5)), unit: 'g' }
}

function decilitres(dl: number): { amount: number; unit: string } {
  if (dl >= 10) return { amount: round1(dl / 10), unit: 'l' }
  if (dl < 0.5) return { amount: Math.max(5, round(dl * 100, 5)), unit: 'ml' }
  return { amount: round1(dl), unit: 'dl' }
}

function litres(l: number): { amount: number; unit: string } {
  return l < 0.5 ? decilitres(l * 10) : { amount: l >= 10 ? Math.round(l) : Math.round(l * 100) / 100, unit: 'l' }
}

/**
 * Convert an amount in a US/imperial unit to metric. The ingredient name decides
 * whether cups of dry goods become grams. Returns null for units that are not imperial.
 */
export function toMetric(amount: number, unit: string, name = ''): { amount: number; unit: string } | null {
  switch (unit) {
    case 'lb': return grams(amount * 454)
    case 'oz': return grams(amount * 28)
    case 'fl oz': {
      const ml = amount * 30
      return ml >= 1000 ? { amount: round1(ml / 1000), unit: 'l' } : { amount: Math.max(5, round(ml, 5)), unit: 'ml' }
    }
    case 'cup': {
      const dl = amount * 2.4
      const density = densityFor(name)
      return density ? grams(dl * density) : decilitres(dl)
    }
    case 'pint': return decilitres(amount * 4.7)
    case 'quart': return litres(amount * 0.95)
    case 'gallon': return litres(amount * 3.8)
    default: return null
  }
}

/** Replace °F with °C and inches with cm in step text, e.g. "350 °F" becomes "175 °C" and "9-inch" "23 cm". */
export function convertStepText(text: string): string {
  return text
    .replace(/(\d{2,3})(?:\s*[°º]\s*F|\s?F\b|\s+degrees\s+F(?:ahrenheit)?\b|\s*[°º]?\s*Fahrenheit\b)/gi, (_, f: string) => {
      const c = round(((Number(f) - 32) * 5) / 9, 5)
      return `${c} °C`
    })
    .replace(/(\d+(?:[.,]\d+)?)(?:\s*[x×]\s*(\d+(?:[.,]\d+)?))?(?:\s*-\s*|\s+)?(?:inch(?:es)?|in\.)(?![a-zæøå])/gi, (_, a: string, b?: string) => {
      const cm = (s: string) => Math.round(Number(s.replace(',', '.')) * 2.5)
      return b ? `${cm(a)}×${cm(b)} cm` : `${cm(a)} cm`
    })
}
