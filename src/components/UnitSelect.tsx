import { useI18n } from '../i18n'
import { COUNT_UNITS, IMPERIAL_UNITS, METRIC_UNITS, MORE_UNITS } from '../units'

const ALL: readonly string[] = [...METRIC_UNITS, ...COUNT_UNITS, ...MORE_UNITS, ...IMPERIAL_UNITS]

/** Dropdown for an ingredient's unit. A unit that isn't in the list (from older recipes) is kept as its own choice. */
export default function UnitSelect({ value, onChange }: { value: string; onChange: (unit: string) => void }) {
  const { t } = useI18n()
  const opts = (units: readonly string[]) => units.map((u) => <option key={u} value={u}>{u}</option>)
  return (
    <select aria-label={t.unit} value={value} onChange={(e) => onChange(e.target.value)} className={value ? undefined : 'placeholder'}>
      <option value="">{t.unit}</option>
      {value && !ALL.includes(value) && <option value={value}>{value}</option>}
      <optgroup label={t.unitsMetric}>{opts(METRIC_UNITS)}</optgroup>
      <optgroup label={t.unitsCount}>{opts(COUNT_UNITS)}</optgroup>
      <optgroup label={t.unitsMore}>{opts(MORE_UNITS)}</optgroup>
      <optgroup label={t.unitsImperial}>{opts(IMPERIAL_UNITS)}</optgroup>
    </select>
  )
}
