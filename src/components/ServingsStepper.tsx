import { useI18n } from '../i18n'
import { MAX_SERVINGS, MIN_SERVINGS } from '../format'

/** A − [n] + control. Defaults to servings (1–99); pass min/max/labels for other counts, e.g. days. */
export default function ServingsStepper({ value, onChange, id, min = MIN_SERVINGS, max = MAX_SERVINGS, labels }: {
  value: number
  onChange: (n: number) => void
  id?: string
  min?: number
  max?: number
  labels?: [string, string]
}) {
  const { t } = useI18n()
  const clamp = (n: number) => (Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : value)
  const [dec, inc] = labels ?? [t.decrease, t.increase]
  return (
    <div className="stepper">
      <button type="button" aria-label={dec} onClick={() => onChange(clamp(value - 1))} disabled={value <= min}>−</button>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(clamp(Number(e.target.value)))}
      />
      <button type="button" aria-label={inc} onClick={() => onChange(clamp(value + 1))} disabled={value >= max}>+</button>
    </div>
  )
}
