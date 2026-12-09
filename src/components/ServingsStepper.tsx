import { useI18n } from '../i18n'
import { clampServings, MAX_SERVINGS, MIN_SERVINGS } from '../format'

export default function ServingsStepper({ value, onChange, id }: { value: number; onChange: (n: number) => void; id?: string }) {
  const { t } = useI18n()
  return (
    <div className="stepper">
      <button type="button" aria-label={t.decrease} onClick={() => onChange(clampServings(value - 1))} disabled={value <= MIN_SERVINGS}>−</button>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={MIN_SERVINGS}
        max={MAX_SERVINGS}
        value={value}
        onChange={(e) => onChange(clampServings(Number(e.target.value)))}
      />
      <button type="button" aria-label={t.increase} onClick={() => onChange(clampServings(value + 1))} disabled={value >= MAX_SERVINGS}>+</button>
    </div>
  )
}
