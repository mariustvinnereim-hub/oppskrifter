// Units for recipe ingredients: the dropdown choices, mapping of free-text and
// English units to them, and conversion of US/imperial units to metric.

/** Metric units. ss, barneskje, ts and krm are kept as spoons, never converted. kopp is a Norwegian cup (2.5 dl). */
export const METRIC_UNITS = ['g', 'hg', 'kg', 'ml', 'cl', 'dl', 'l', 'ss', 'barneskje', 'ts', 'krm', 'kopp'] as const
/** Count units shown first in the dropdown. */
export const COUNT_UNITS = ['stk', 'fedd', 'klype', 'bunt', 'skive', 'pk', 'boks', 'glass', 'beger'] as const
/** Less common count units, under "Flere". */
export const MORE_UNITS = ['dæsj', 'skvett', 'neve', 'kvast', 'blad', 'pose', 'flaske', 'porsjon', 'etter smak'] as const
/** US/imperial units. Picking one converts the amount to metric at once. */
export const IMPERIAL_UNITS = ['lb', 'oz', 'stick', 'fl oz', 'cup', 'pint', 'quart', 'gallon'] as const

export type ImperialUnit = (typeof IMPERIAL_UNITS)[number]

const KNOWN = new Set<string>([...METRIC_UNITS, ...COUNT_UNITS, ...MORE_UNITS, ...IMPERIAL_UNITS])

/** Other spellings, plurals and English names, mapped to a dropdown unit. */
export const ALIASES: Record<string, string> = {
  // metric
  gram: 'g', gr: 'g', grams: 'g', gramm: 'g', hekto: 'hg', hektogram: 'hg', kilo: 'kg', kilogram: 'kg', kilograms: 'kg',
  milliliter: 'ml', milliliters: 'ml', millilitre: 'ml', millilitres: 'ml', centiliter: 'cl', centilitre: 'cl', centiliters: 'cl', centilitres: 'cl', desiliter: 'dl', liter: 'l', litre: 'l', liters: 'l', litres: 'l',
  spiseskje: 'ss', spiseskjeer: 'ss', tbsp: 'ss', tbs: 'ss', tablespoon: 'ss', tablespoons: 'ss',
  teskje: 'ts', teskjeer: 'ts', tsp: 'ts', teaspoon: 'ts', teaspoons: 'ts',
  kryddermål: 'krm', kopper: 'kopp', barneskjeer: 'barneskje',
  dsp: 'barneskje', dessertspoon: 'barneskje', dessertspoons: 'barneskje', 'dessert spoon': 'barneskje', 'dessert spoons': 'barneskje', dessertskje: 'barneskje', dessertskjeer: 'barneskje',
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
  sticks: 'stick',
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

/**
 * Size of each unit that can be measured: grams for weight, millilitres for volume.
 * Shared by the recipe editor's US-to-metric conversion and the unit converter.
 * US sizes are from Wikipedia's "Cooking weights and measures"; kopp is Matprat's Norwegian cup.
 */
export const UNIT_SIZES: Record<string, { kind: 'mass' | 'volume'; size: number }> = {
  g: { kind: 'mass', size: 1 },
  hg: { kind: 'mass', size: 100 },
  kg: { kind: 'mass', size: 1000 },
  ml: { kind: 'volume', size: 1 },
  cl: { kind: 'volume', size: 10 },
  dl: { kind: 'volume', size: 100 },
  l: { kind: 'volume', size: 1000 },
  krm: { kind: 'volume', size: 1 },
  ts: { kind: 'volume', size: 5 },
  ss: { kind: 'volume', size: 15 },
  barneskje: { kind: 'volume', size: 10 }, // dessertspoon in English
  kopp: { kind: 'volume', size: 250 },
  lb: { kind: 'mass', size: 453.6 },
  oz: { kind: 'mass', size: 28.35 },
  stick: { kind: 'mass', size: 113.4 }, // a US stick of butter, 1/4 lb
  'fl oz': { kind: 'volume', size: 29.57 },
  cup: { kind: 'volume', size: 236.6 },
  pint: { kind: 'volume', size: 473.2 },
  quart: { kind: 'volume', size: 946.4 },
  gallon: { kind: 'volume', size: 3785.4 },
}

/** Units that can be converted to each other: the weight and volume units, metric first. */
export const MEASURE_UNITS = Object.keys(UNIT_SIZES)

/** Dry goods with known weight per volume, so cups of these become grams. Source: Matprat's omregningstabell. */
export interface Density { id: string; no: string; en: string; gPerDl: number; gPerSs: number; words: RegExp }
export const DENSITIES: Density[] = [
  { id: 'hvetemel', no: 'Hvetemel', en: 'Wheat flour', gPerDl: 55, gPerSs: 9, words: /\b(hvetemel|mel|flour|sammalt)\b/i },
  { id: 'sukker', no: 'Sukker', en: 'Sugar', gPerDl: 90, gPerSs: 13, words: /(?<!(powdered|icing|confectioners'?) )\b(sukker|sugar)\b/i },
  { id: 'melis', no: 'Melis', en: 'Icing sugar', gPerDl: 55, gPerSs: 8, words: /\b(melis|powdered sugar|icing sugar|confectioners'? sugar)\b/i },
  { id: 'smor', no: 'Smør', en: 'Butter', gPerDl: 85, gPerSs: 15, words: /\b(smør|butter)\b/i },
  { id: 'havregryn', no: 'Havregryn', en: 'Rolled oats', gPerDl: 40, gPerSs: 6, words: /\b(havregryn|oats|rolled oats|oatmeal)\b/i },
]

/** The dry good an ingredient name is, or null if it is not one of the known ones. */
export function densityOf(name: string): Density | null {
  const s = name.toLowerCase()
  // Skip liquids that mention a dry good, e.g. "buttermilk" or "sugar syrup".
  if (/\b(buttermilk|syrup|sirup|melk|milk)\b/.test(s)) return null
  return DENSITIES.find((d) => d.words.test(s)) ?? null
}

/** Grams per dl for an ingredient name, or null if it is not one of the known dry goods. */
export function densityFor(name: string): number | null {
  return densityOf(name)?.gPerDl ?? null
}

/** Grams per ml of a dry good. Spoons use Matprat's own spoon weights, which are a little off the per-dl ones. */
function gramsPerMl(d: Density, unit: string): number {
  return unit === 'ss' || unit === 'barneskje' || unit === 'ts' || unit === 'krm' ? d.gPerSs / 15 : d.gPerDl / 100
}

/**
 * Convert an amount between any two weight or volume units, exactly (no rounding).
 * Weight to volume and back needs a dry good from DENSITIES. Returns null when the units can't be converted.
 */
export function convertUnit(amount: number, from: string, to: string, density?: Density | null): number | null {
  const a = UNIT_SIZES[from]
  const b = UNIT_SIZES[to]
  if (!a || !b) return null
  const base = amount * a.size
  if (a.kind === b.kind) return base / b.size
  if (!density) return null
  return a.kind === 'volume' ? (base * gramsPerMl(density, from)) / b.size : base / gramsPerMl(density, to) / b.size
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
  if (!isImperial(unit)) return null
  const size = UNIT_SIZES[unit]
  if (size.kind === 'mass') return grams(amount * size.size)
  const ml = amount * size.size
  switch (unit) {
    case 'fl oz':
      return ml >= 1000 ? { amount: round1(ml / 1000), unit: 'l' } : { amount: Math.max(5, round(ml, 5)), unit: 'ml' }
    case 'cup': {
      const density = densityFor(name)
      return density ? grams((ml / 100) * density) : decilitres(ml / 100)
    }
    case 'pint': return decilitres(ml / 100)
    default: return litres(ml / 1000)
  }
}

/** Convert a temperature between °C and °F. */
export function convertTemperature(degrees: number, from: 'C' | 'F'): number {
  return from === 'F' ? ((degrees - 32) * 5) / 9 : (degrees * 9) / 5 + 32
}

/** Replace °F with °C and inches with cm in step text, e.g. "350 °F" becomes "175 °C" and "9-inch" "23 cm". */
export function convertStepText(text: string): string {
  return text
    .replace(/(\d{2,3})(?:\s*[°º]\s*F|\s?F\b|\s+degrees\s+F(?:ahrenheit)?\b|\s*[°º]?\s*Fahrenheit\b)/gi, (_, f: string) => {
      const c = round(convertTemperature(Number(f), 'F'), 5)
      return `${c} °C`
    })
    .replace(/(\d+(?:[.,]\d+)?)(?:\s*[x×]\s*(\d+(?:[.,]\d+)?))?(?:\s*-\s*|\s+)?(?:inch(?:es)?|in\.)(?![a-zæøå])/gi, (_, a: string, b?: string) => {
      const cm = (s: string) => Math.round(Number(s.replace(',', '.')) * 2.5)
      return b ? `${cm(a)}×${cm(b)} cm` : `${cm(a)} cm`
    })
}
