import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { imageUrl, IMAGE_BUCKET, supabase } from '../supabase'
import { useAuth } from '../auth'
import { useI18n } from '../i18n'
import { formatMinutes, scaleAmount } from '../format'
import ServingsStepper from '../components/ServingsStepper'
import Stars from '../components/Stars'
import AddToList from '../components/AddToList'
import Modal from '../components/Modal'
import { Description, IngredientList, StepList } from '../components/RecipeBody'
import { isHeading, type Ingredient, type Recipe, type RecipeMark } from '../types'

export function shareUrl(token: string) {
  return `${window.location.origin}${import.meta.env.BASE_URL}share/${token}`
}

export function RecipeTimes({ prep, cook }: { prep: number | null; cook: number | null }) {
  const { t } = useI18n()
  if (!prep && !cook) return null
  return (
    <p className="times small">
      {prep ? <span>{t.prep}: {formatMinutes(prep)}</span> : null}
      {cook ? <span>{t.cook}: {formatMinutes(cook)}</span> : null}
      {prep && cook ? <span>{t.total}: {formatMinutes(prep + cook)}</span> : null}
    </p>
  )
}

export default function RecipeView() {
  const { id } = useParams()
  const { t } = useI18n()
  const { session } = useAuth()
  const me = session!.user.id
  const navigate = useNavigate()
  const [recipe, setRecipe] = useState<Recipe | null | undefined>(undefined)
  const [owner, setOwner] = useState('')
  const [original, setOriginal] = useState<{ id: string; name: string } | null>(null)
  const [servings, setServings] = useState<number | null>(null)
  const [mark, setMark] = useState<Pick<RecipeMark, 'favorite' | 'rating'>>({ favorite: false, rating: null })
  const [listOpen, setListOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    // The week plan links here with ?servings= so the recipe opens scaled for all its days.
    const fromLink = Number(new URLSearchParams(window.location.search).get('servings'))
    setServings(fromLink >= 1 && fromLink <= 99 ? Math.round(fromLink) : null)
    supabase.from('recipes').select('*').eq('id', id!).maybeSingle().then(async ({ data }) => {
      setRecipe(data as Recipe | null)
      if (!data) return
      const [p, m, o] = await Promise.all([
        supabase.from('profiles').select('display_name').eq('id', data.owner_id).maybeSingle(),
        supabase.from('recipe_marks').select('favorite, rating').eq('recipe_id', data.id).eq('user_id', me).maybeSingle(),
        data.copied_from ? supabase.from('recipes').select('id, name').eq('id', data.copied_from).maybeSingle() : Promise.resolve({ data: null }),
      ])
      setOwner(p.data?.display_name ?? '')
      if (m.data) setMark(m.data)
      setOriginal(o.data)
    })
  }, [id, me])

  if (recipe === undefined) return <main className="page narrow"><p className="muted">{t.loading}</p></main>
  if (recipe === null) return <main className="page narrow"><p>{t.notFound}</p><Link to="/">← {t.recipes}</Link></main>

  const shownServings = servings ?? recipe.servings
  const isOwner = recipe.owner_id === me
  const img = imageUrl(recipe.image_path)
  // Only real ingredients (not subheadings) go to the shopping list.
  const scaled = recipe.ingredients.filter((i): i is Ingredient => !isHeading(i)).map((i) => ({ ...i, amount: scaleAmount(i.amount, recipe.servings, shownServings) }))

  async function saveMark(next: Pick<RecipeMark, 'favorite' | 'rating'>) {
    setMark(next)
    await supabase.from('recipe_marks').upsert({ user_id: me, recipe_id: recipe!.id, ...next })
  }

  async function remove() {
    if (!recipe || !confirm(t.confirmDelete)) return
    if (recipe.image_path) await supabase.storage.from(IMAGE_BUCKET).remove([recipe.image_path])
    await supabase.from('recipes').delete().eq('id', recipe.id)
    navigate('/')
  }

  async function copy() {
    if (!recipe) return
    setBusy(true)
    const newId = crypto.randomUUID()
    let image_path: string | null = null
    if (recipe.image_path) {
      const to = `${me}/${newId}-${Date.now()}.jpg`
      const res = await supabase.storage.from(IMAGE_BUCKET).copy(recipe.image_path, to)
      if (!res.error) image_path = to
    }
    const { id: _id, owner_id: _o, created_at: _c, updated_at: _u, share_token: _s, ...rest } = recipe
    const res = await supabase.from('recipes').insert({ ...rest, id: newId, image_path, copied_from: recipe.id })
    setBusy(false)
    if (res.error) return setMsg(res.error.message)
    navigate(`/recipes/${newId}/edit`)
  }

  async function setSharing(on: boolean) {
    const share_token = on ? crypto.randomUUID() : null
    const res = await supabase.from('recipes').update({ share_token }).eq('id', recipe!.id)
    if (!res.error) setRecipe({ ...recipe!, share_token })
  }

  return (
    <main className="page narrow recipe">
      <div className="row between wrap gap no-print">
        <Link to="/" className="muted">← {t.recipes}</Link>
        <div className="row gap wrap">
          {isOwner ? (
            <>
              <Link to={`/recipes/${recipe.id}/edit`} className="button">{t.edit}</Link>
              <button className="danger" onClick={remove}>{t.delete}</button>
            </>
          ) : (
            <button onClick={copy} disabled={busy}>{t.copyRecipe}</button>
          )}
        </div>
      </div>
      {msg && <p className="error">{msg}</p>}

      {img && <img className="hero" src={img} alt={recipe.name} />}
      <div className="row between gap title-row">
        <h1>{recipe.name}</h1>
        <button className={`fav no-print ${mark.favorite ? 'on' : ''}`} aria-pressed={mark.favorite} aria-label={t.favorite} onClick={() => saveMark({ ...mark, favorite: !mark.favorite })}>
          {mark.favorite ? '♥' : '♡'}
        </button>
      </div>
      <p className="muted small meta">
        {!isOwner && owner && <span>{t.by} {owner}</span>}
        {recipe.tags.length > 0 && <span className="tags">{recipe.tags.join(' · ')}</span>}
        <span className="no-print"><Stars value={mark.rating} onChange={(rating) => saveMark({ ...mark, rating })} /></span>
      </p>
      <RecipeTimes prep={recipe.prep_minutes} cook={recipe.cook_minutes} />
      {original && <p className="muted small">{t.copiedFrom} <Link to={`/recipes/${original.id}`}>{original.name}</Link></p>}

      <div className="toolbar no-print">
        <Link to={`/recipes/${recipe.id}/cook?servings=${shownServings}`} className="button primary">👩‍🍳 {t.cookMode}</Link>
        <button onClick={() => setListOpen(true)}>🛒 {t.addToList}</button>
        <button onClick={() => window.print()}>🖨 {t.print}</button>
        {isOwner && <button onClick={() => setShareOpen(true)}>🔗 {t.share}</button>}
      </div>

      <section className="servings row gap">
        <label htmlFor="servings">{t.servings}</label>
        <ServingsStepper id="servings" value={shownServings} onChange={setServings} />
      </section>

      <Description text={recipe.description} />

      <section>
        <h2>{t.ingredients}</h2>
        <IngredientList items={recipe.ingredients} from={recipe.servings} to={shownServings} />
      </section>

      <section>
        <h2>{t.procedure}</h2>
        <StepList steps={recipe.steps} />
      </section>

      {recipe.source_url && (
        <p className="muted small source">{t.source}: <a href={recipe.source_url} target="_blank" rel="noreferrer">{new URL(recipe.source_url).hostname}</a></p>
      )}

      <AddToList open={listOpen} onClose={() => setListOpen(false)} items={scaled} recipeId={recipe.id} />
      <Modal open={shareOpen} onClose={() => setShareOpen(false)} title={t.share}>
        {recipe.share_token ? (
          <>
            <p className="small">{t.shareOn}</p>
            <input readOnly value={shareUrl(recipe.share_token)} onFocus={(e) => e.target.select()} />
            <div className="row gap wrap">
              <button className="primary" onClick={() => navigator.clipboard.writeText(shareUrl(recipe.share_token!)).then(() => setCopied(true))}>{copied ? t.linkCopied : t.copyLink}</button>
              <button onClick={() => setSharing(false)}>{t.stopSharing}</button>
            </div>
          </>
        ) : (
          <button className="primary" onClick={() => setSharing(true)}>{t.share}</button>
        )}
      </Modal>
    </main>
  )
}
