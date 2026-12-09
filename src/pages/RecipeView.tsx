import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { imageUrl, IMAGE_BUCKET, supabase } from '../supabase'
import { useAuth } from '../auth'
import { useI18n } from '../i18n'
import { formatAmount, scaleAmount } from '../format'
import ServingsStepper from '../components/ServingsStepper'
import type { Recipe } from '../types'

export default function RecipeView() {
  const { id } = useParams()
  const { t, locale } = useI18n()
  const { session, profile } = useAuth()
  const navigate = useNavigate()
  const [recipe, setRecipe] = useState<Recipe | null | undefined>(undefined)
  const [owner, setOwner] = useState('')
  const [servings, setServings] = useState<number | null>(null)

  useEffect(() => {
    supabase.from('recipes').select('*').eq('id', id!).maybeSingle().then(async ({ data }) => {
      setRecipe(data as Recipe | null)
      if (data) {
        const { data: p } = await supabase.from('profiles').select('display_name').eq('id', data.owner_id).maybeSingle()
        setOwner(p?.display_name ?? '')
      }
    })
  }, [id])

  if (recipe === undefined) return <main className="page narrow"><p className="muted">{t.loading}</p></main>
  if (recipe === null) return <main className="page narrow"><p>{t.notFound}</p><Link to="/">← {t.recipes}</Link></main>

  // Open scaled to the viewer's default servings until they change it.
  const shownServings = servings ?? profile?.default_servings ?? recipe.servings
  const isOwner = recipe.owner_id === session!.user.id
  const img = imageUrl(recipe.image_path)

  async function remove() {
    if (!recipe || !confirm(t.confirmDelete)) return
    if (recipe.image_path) await supabase.storage.from(IMAGE_BUCKET).remove([recipe.image_path])
    await supabase.from('recipes').delete().eq('id', recipe.id)
    navigate('/')
  }

  return (
    <main className="page narrow recipe">
      <div className="row between wrap gap">
        <Link to="/" className="muted">← {t.recipes}</Link>
        {isOwner && (
          <div className="row gap">
            <Link to={`/recipes/${recipe.id}/edit`} className="button">{t.edit}</Link>
            <button className="danger" onClick={remove}>{t.delete}</button>
          </div>
        )}
      </div>

      {img && <img className="hero" src={img} alt={recipe.name} />}
      <h1>{recipe.name}</h1>
      <p className="muted small">
        {!isOwner && owner && <>{t.by} {owner}</>}
        {recipe.tags.length > 0 && <span className="tags">{!isOwner && owner ? ' · ' : ''}{recipe.tags.join(' · ')}</span>}
      </p>

      <section className="servings row gap">
        <label htmlFor="servings">{t.servings}</label>
        <ServingsStepper id="servings" value={shownServings} onChange={setServings} />
      </section>

      <section>
        <h2>{t.ingredients}</h2>
        <ul className="ingredients">
          {recipe.ingredients.map((ing, i) => (
            <li key={i}>
              <span className="qty">{formatAmount(scaleAmount(ing.amount, recipe.servings, shownServings), locale)} {ing.unit}</span>
              <span>{ing.name}</span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>{t.procedure}</h2>
        <ol className="steps">
          {recipe.steps.map((s, i) => <li key={i}>{s}</li>)}
        </ol>
      </section>
    </main>
  )
}
