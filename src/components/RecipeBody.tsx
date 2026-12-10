import { useI18n } from '../i18n'
import { formatAmount, scaleAmount } from '../format'
import { isHeading, type IngredientEntry, type StepEntry } from '../types'

export function IngredientList({ items, from, to }: { items: IngredientEntry[]; from: number; to: number }) {
  const { locale } = useI18n()
  return (
    <ul className="ingredients">
      {items.map((ing, i) =>
        isHeading(ing) ? (
          <li key={i} className="subheading"><h3>{ing.heading}</h3></li>
        ) : (
          <li key={i}>
            <span className="qty">{formatAmount(scaleAmount(ing.amount, from, to), locale)} {ing.unit}</span>
            <span>{ing.name}</span>
          </li>
        ),
      )}
    </ul>
  )
}

/** Split steps into sections at each subheading; numbering restarts per section. */
export function stepSections(steps: StepEntry[]): { heading: string | null; steps: string[] }[] {
  const out: { heading: string | null; steps: string[] }[] = [{ heading: null, steps: [] }]
  for (const s of steps) {
    if (isHeading(s)) out.push({ heading: s.heading, steps: [] })
    else out[out.length - 1].steps.push(s)
  }
  return out.filter((sec) => sec.heading !== null || sec.steps.length > 0)
}

export function StepList({ steps }: { steps: StepEntry[] }) {
  return (
    <>
      {stepSections(steps).map((sec, i) => (
        <div key={i} className="step-section">
          {sec.heading && <h3 className="subheading">{sec.heading}</h3>}
          <ol className="steps">{sec.steps.map((s, j) => <li key={j}>{s}</li>)}</ol>
        </div>
      ))}
    </>
  )
}

export function Description({ text }: { text: string | null | undefined }) {
  if (!text?.trim()) return null
  return <p className="description">{text}</p>
}
