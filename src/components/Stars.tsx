import { useI18n } from '../i18n'

export default function Stars({ value, onChange }: { value: number | null; onChange?: (n: number | null) => void }) {
  const { t } = useI18n()
  return (
    <span className="stars" role={onChange ? 'radiogroup' : undefined} aria-label={t.rating}>
      {[1, 2, 3, 4, 5].map((n) =>
        onChange ? (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n}`} className={value && n <= value ? 'on' : ''} onClick={() => onChange(value === n ? null : n)}>★</button>
        ) : (
          <span key={n} className={value && n <= value ? 'on' : ''} aria-hidden>★</span>
        ),
      )}
    </span>
  )
}
