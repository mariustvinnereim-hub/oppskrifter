import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../supabase'
import { useI18n } from '../i18n'
import { clampServings, formatAmount, scaleAmount } from '../format'
import ServingsStepper from '../components/ServingsStepper'
import { stepSections } from '../components/RecipeBody'
import { isHeading, type Recipe } from '../types'

export default function CookMode() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { t, locale } = useI18n()
  const [recipe, setRecipe] = useState<Recipe | null>(null)
  const [servings, setServings] = useState(() => clampServings(Number(params.get('servings') ?? 6)))
  const [doneIng, setDoneIng] = useState<Set<number>>(new Set())
  const [doneSteps, setDoneSteps] = useState<Set<number>>(new Set())
  const [awake, setAwake] = useState(false)

  useEffect(() => {
    supabase.from('recipes').select('*').eq('id', id!).maybeSingle().then(({ data }) => setRecipe(data as Recipe | null))
  }, [id])

  // Keep the screen on while cooking (Screen Wake Lock API, supported in modern browsers).
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    const request = async () => {
      try {
        lock = await navigator.wakeLock?.request('screen')
        setAwake(Boolean(lock))
        lock?.addEventListener('release', () => setAwake(false))
      } catch {
        setAwake(false)
      }
    }
    request()
    const onVisible = () => document.visibilityState === 'visible' && request()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      lock?.release()
    }
  }, [])

  const toggle = (set: Set<number>, i: number) => {
    const next = new Set(set)
    if (next.has(i)) next.delete(i)
    else next.add(i)
    return next
  }

  if (!recipe) return <main className="page narrow"><p className="muted">{t.loading}</p></main>

  return (
    <main className="page narrow cook">
      <div className="row between gap wrap">
        <h1>{recipe.name}</h1>
        <Link to={`/recipes/${recipe.id}`} className="button primary">{t.exitCookMode}</Link>
      </div>
      <p className="muted small">{awake ? `☀ ${t.screenAwake} · ` : ''}{t.tapToTick}</p>
      <section className="servings row gap">
        <label htmlFor="servings">{t.servings}</label>
        <ServingsStepper id="servings" value={servings} onChange={setServings} />
      </section>
      <h2>{t.ingredients}</h2>
      <ul className="cook-list">
        {recipe.ingredients.map((ing, i) =>
          isHeading(ing) ? (
            <li key={i} className="subheading"><h3>{ing.heading}</h3></li>
          ) : (
          <li key={i}>
            <button className={doneIng.has(i) ? 'done' : ''} aria-pressed={doneIng.has(i)} onClick={() => setDoneIng(toggle(doneIng, i))}>
              <strong>{formatAmount(scaleAmount(ing.amount, recipe.servings, servings), locale)} {ing.unit}</strong> {ing.name}
            </button>
          </li>
          ),
        )}
      </ul>
      <h2>{t.procedure}</h2>
      {stepSections(recipe.steps).map((sec, si) => (
        <div key={si} className="step-section">
          {sec.heading && <h3 className="subheading">{sec.heading}</h3>}
          <ol className="cook-list steps-big">
            {sec.steps.map((s, i) => {
              const key = si * 1000 + i
              return (
                <li key={i}>
                  <button className={doneSteps.has(key) ? 'done' : ''} aria-pressed={doneSteps.has(key)} onClick={() => setDoneSteps(toggle(doneSteps, key))}>
                    <span className="step-num">{i + 1}</span>
                    <span>{s}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </div>
      ))}
    </main>
  )
}
