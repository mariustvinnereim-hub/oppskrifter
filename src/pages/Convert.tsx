import { useState } from 'react'
import { useI18n } from '../i18n'
import { formatAmount, parseAmount } from '../format'
import { convertTemperature, convertUnit, DENSITIES, IMPERIAL_UNITS, MEASURE_UNITS, UNIT_SIZES } from '../units'

const MATPRAT = 'https://www.matprat.no/artikler/mengde-mal-og-vekt/mal-og-vekt/'
const metric = MEASURE_UNITS.filter((u) => !(IMPERIAL_UNITS as readonly string[]).includes(u))
const imperial = MEASURE_UNITS.filter((u) => (IMPERIAL_UNITS as readonly string[]).includes(u))

/** Unit converter, plus Matprat's conversion table for common dry goods and spoon and cup sizes. */
export default function Convert() {
  const { t, lang, locale } = useI18n()
  const [amount, setAmount] = useState('1')
  const [from, setFrom] = useState('cup')
  const [to, setTo] = useState('dl')
  const [ingId, setIngId] = useState('')
  const [temp, setTemp] = useState('180')
  const [tempFrom, setTempFrom] = useState<'C' | 'F'>('C')

  const ing = DENSITIES.find((d) => d.id === ingId) ?? null
  const n = parseAmount(amount)
  const result = n === null ? null : convertUnit(n, from, to, ing)
  const fmt = (x: number) => formatAmount(x, locale)
  // The table keeps Matprat's halves, e.g. 137,5 g.
  const fmtTable = (x: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(x)
  const name = (u: string) => (t.unitNames[u] ? `${u} (${t.unitNames[u]})` : u)
  const others = n === null ? [] : MEASURE_UNITS
    .filter((u) => u !== from && u !== to)
    .map((u) => ({ u, v: convertUnit(n, from, u, ing) }))
    .filter((x): x is { u: string; v: number } => x.v !== null)

  const unitSelect = (label: string, value: string, set: (u: string) => void) => (
    <label>
      {label}
      <select value={value} onChange={(e) => set(e.target.value)}>
        <optgroup label={t.unitsMetric}>{metric.map((u) => <option key={u} value={u}>{name(u)}</option>)}</optgroup>
        <optgroup label={t.convertUs}>{imperial.map((u) => <option key={u} value={u}>{name(u)}</option>)}</optgroup>
      </select>
    </label>
  )

  const t2 = parseAmount(temp)
  const tempOther = tempFrom === 'C' ? 'F' : 'C'

  return (
    <main className="page narrow stack">
      <h1>{t.convert}</h1>
      <p className="muted" style={{ margin: 0 }}>{t.convertIntro}</p>

      <section className="panel stack">
        <div className="convert-grid">
          <label>
            {t.convertAmount}
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>
          {unitSelect(t.convertFrom, from, setFrom)}
          <button type="button" className="icon convert-swap" aria-label={t.convertSwap} title={t.convertSwap} onClick={() => { setFrom(to); setTo(from) }}>⇄</button>
          {unitSelect(t.convertTo, to, setTo)}
        </div>
        <label>
          {t.convertIngredient}
          <select value={ingId} onChange={(e) => setIngId(e.target.value)}>
            <option value="">{t.convertNoIngredient}</option>
            {DENSITIES.map((d) => <option key={d.id} value={d.id}>{d[lang]}</option>)}
          </select>
        </label>
        {n !== null && (
          result === null
            ? <p className="notice">{t.convertNeedIngredient}</p>
            : <p className="convert-result">{amount} {from} = <strong>{fmt(result)} {to}</strong></p>
        )}
        {others.length > 0 && (
          <details>
            <summary className="muted">{t.convertOther}</summary>
            <ul className="convert-others">
              {others.map(({ u, v }) => <li key={u}><strong>{fmt(v)}</strong> {name(u)}</li>)}
            </ul>
          </details>
        )}
      </section>

      <section className="panel stack">
        <h2>{t.convertTemperature}</h2>
        <div className="row gap wrap">
          <input aria-label={t.convertTemperature} inputMode="decimal" value={temp} onChange={(e) => setTemp(e.target.value)} style={{ flex: '0 1 7rem' }} />
          <div className="segmented" role="tablist">
            {(['C', 'F'] as const).map((u) => <button key={u} type="button" role="tab" aria-selected={tempFrom === u} onClick={() => setTempFrom(u)}>°{u}</button>)}
          </div>
          {t2 !== null && <span className="convert-result">= <strong>{Math.round(convertTemperature(t2, tempFrom))} °{tempOther}</strong></span>}
        </div>
      </section>

      <section className="panel stack">
        <h2>{t.convertTable}</h2>
        <p className="muted small" style={{ margin: 0 }}>{t.convertTableNote}</p>
        <div className="table-scroll">
          <table className="convert-table">
            <thead>
              <tr><th>{t.convertIngredient}</th><th>1 dl</th><th>1 ss</th><th>1 kopp</th><th>100 g</th></tr>
            </thead>
            <tbody>
              {DENSITIES.map((d) => (
                <tr key={d.id}>
                  <th>{d[lang]}</th>
                  <td>{fmtTable(d.gPerDl)} g</td>
                  <td>{fmtTable(d.gPerSs)} g</td>
                  <td>{fmtTable(convertUnit(1, 'kopp', 'g', d)!)} g</td>
                  <td>{fmtTable(convertUnit(100, 'g', 'dl', d)!)} dl</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel stack">
        <h2>{t.convertSpoons}</h2>
        <table className="convert-table">
          <tbody>
            {['krm', 'ts', 'ss', 'dsp', 'kopp', 'cup'].map((u) => (
              <tr key={u}><th>1 {name(u)}</th><td>{size(u, fmt)}{u === 'ss' && ' = 3 ts'}</td></tr>
            ))}
            <tr><th>{t.convertCupLarge}</th><td>{fmt(3.2)} dl</td></tr>
            <tr><th>{t.convertCupMedium}</th><td>{fmt(2.5)} dl</td></tr>
            <tr><th>{t.convertCupSmall}</th><td>{fmt(1.5)} dl</td></tr>
          </tbody>
        </table>
        <h2>{t.convertUs}</h2>
        <table className="convert-table">
          <tbody>
            {imperial.filter((u) => u !== 'dsp' && u !== 'cup').map((u) => (
              <tr key={u}><th>1 {name(u)}</th><td>{size(u, fmt)}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="muted small" style={{ margin: 0 }}>
          {t.convertSource}: <a href={MATPRAT} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>Matprat – Mål og vekt</a>
        </p>
      </section>
    </main>
  )
}

/** A unit's size in the most readable metric unit, e.g. "2,37 dl" or "454 g". */
function size(unit: string, fmt: (n: number) => string): string {
  const { kind, size: s } = UNIT_SIZES[unit]
  if (kind === 'mass') return s >= 1000 ? `${fmt(s / 1000)} kg` : `${fmt(s)} g`
  if (s >= 1000) return `${fmt(s / 1000)} l`
  if (s >= 100) return `${fmt(s / 100)} dl`
  return `${fmt(s)} ml`
}
