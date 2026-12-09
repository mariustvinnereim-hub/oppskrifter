import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { imageUrl, IMAGE_BUCKET, supabase } from '../supabase'
import { useAuth } from '../auth'
import { useI18n } from '../i18n'
import { formatAmount, normalizeTag, parseAmount } from '../format'
import { resizeImage } from '../image'
import ServingsStepper from '../components/ServingsStepper'
import type { Recipe } from '../types'

interface IngRow { amount: string; unit: string; name: string }
const emptyIng = (): IngRow => ({ amount: '', unit: '', name: '' })

function move<T>(list: T[], i: number, d: number): T[] {
  const j = i + d
  if (j < 0 || j >= list.length) return list
  const next = [...list]
  ;[next[i], next[j]] = [next[j], next[i]]
  return next
}

export default function RecipeEdit() {
  const { id } = useParams()
  const isNew = !id
  const { t, locale } = useI18n()
  const { session, profile } = useAuth()
  const me = session!.user.id
  const navigate = useNavigate()

  const [loaded, setLoaded] = useState(isNew)
  const [name, setName] = useState('')
  const [servings, setServings] = useState(profile?.default_servings ?? 6)
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState('')
  const [ings, setIngs] = useState<IngRow[]>([emptyIng()])
  const [steps, setSteps] = useState<string[]>([''])
  const [imagePath, setImagePath] = useState<string | null>(null)
  const [newImage, setNewImage] = useState<File | null>(null)
  const [removeImage, setRemoveImage] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  const [knownTags, setKnownTags] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.from('recipes').select('tags').then(({ data }) => {
      const s = new Set<string>()
      data?.forEach((r) => (r.tags as string[]).forEach((x) => s.add(x)))
      setKnownTags([...s].sort())
    })
    if (isNew) return
    supabase.from('recipes').select('*').eq('id', id).maybeSingle().then(({ data }) => {
      const r = data as Recipe | null
      if (!r || r.owner_id !== me) return navigate(`/recipes/${id}`, { replace: true })
      setName(r.name)
      setServings(r.servings)
      setTags(r.tags)
      setIngs(r.ingredients.length ? r.ingredients.map((x) => ({ amount: formatAmount(x.amount, locale), unit: x.unit, name: x.name })) : [emptyIng()])
      setSteps(r.steps.length ? r.steps : [''])
      setImagePath(r.image_path)
      setLoaded(true)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  useEffect(() => {
    if (!newImage) return setPreview(null)
    const u = URL.createObjectURL(newImage)
    setPreview(u)
    return () => URL.revokeObjectURL(u)
  }, [newImage])

  function addTag(raw: string) {
    const tag = normalizeTag(raw)
    if (tag && !tags.includes(tag)) setTags([...tags, tag])
    setTagInput('')
  }

  function onTagKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      addTag(tagInput)
    } else if (e.key === 'Backspace' && !tagInput && tags.length) {
      setTags(tags.slice(0, -1))
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const recipeId = id ?? crypto.randomUUID()
      let path = removeImage ? null : imagePath
      if (newImage) {
        const blob = await resizeImage(newImage)
        const newPath = `${me}/${recipeId}-${Date.now()}.jpg`
        const up = await supabase.storage.from(IMAGE_BUCKET).upload(newPath, blob, { contentType: 'image/jpeg' })
        if (up.error) throw up.error
        path = newPath
      }
      const row = {
        id: recipeId,
        name: name.trim(),
        servings,
        tags: tagInput.trim() ? [...new Set([...tags, normalizeTag(tagInput)])] : tags,
        ingredients: ings
          .filter((x) => x.name.trim() || x.amount.trim())
          .map((x) => ({ amount: parseAmount(x.amount), unit: x.unit.trim(), name: x.name.trim() })),
        steps: steps.map((s) => s.trim()).filter(Boolean),
        image_path: path,
      }
      const res = isNew ? await supabase.from('recipes').insert(row) : await supabase.from('recipes').update(row).eq('id', recipeId)
      if (res.error) throw res.error
      if (imagePath && imagePath !== path) await supabase.storage.from(IMAGE_BUCKET).remove([imagePath])
      navigate(`/recipes/${recipeId}`, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setBusy(false)
    }
  }

  if (!loaded) return <main className="page narrow"><p className="muted">{t.loading}</p></main>

  const currentImg = preview ?? (removeImage ? null : imageUrl(imagePath))

  return (
    <main className="page narrow">
      <form onSubmit={save} className="stack editor">
        <label>
          {t.name}
          <input required value={name} onChange={(e) => setName(e.target.value)} autoFocus={isNew} />
        </label>

        <div className="field">
          <span className="label">{t.image}</span>
          {currentImg && <img className="hero" src={currentImg} alt="" />}
          <div className="row gap wrap">
            <label className="button file">
              {t.chooseImage}
              <input type="file" accept="image/*" hidden onChange={(e) => { setNewImage(e.target.files?.[0] ?? null); setRemoveImage(false) }} />
            </label>
            {currentImg && <button type="button" onClick={() => { setNewImage(null); setRemoveImage(true) }}>{t.removeImage}</button>}
          </div>
        </div>

        <div className="field">
          <label htmlFor="tag-input" className="label">{t.tags}</label>
          <div className="tag-input">
            {tags.map((tag) => (
              <span key={tag} className="chip" aria-pressed="true">
                {tag}
                <button type="button" aria-label={`${t.remove} ${tag}`} onClick={() => setTags(tags.filter((x) => x !== tag))}>×</button>
              </span>
            ))}
            <input id="tag-input" list="known-tags" value={tagInput} placeholder={t.addTag} onChange={(e) => setTagInput(e.target.value)} onKeyDown={onTagKey} onBlur={() => tagInput && addTag(tagInput)} />
            <datalist id="known-tags">{knownTags.filter((k) => !tags.includes(k)).map((k) => <option key={k} value={k} />)}</datalist>
          </div>
        </div>

        <div className="field">
          <label htmlFor="servings" className="label">{t.servings}</label>
          <ServingsStepper id="servings" value={servings} onChange={setServings} />
          <p className="muted small">{t.baseServingsHelp}</p>
        </div>

        <fieldset>
          <legend>{t.ingredients}</legend>
          {ings.map((ing, i) => (
            <div key={i} className="ing-row">
              <input aria-label={t.amount} placeholder={t.amount} inputMode="decimal" value={ing.amount} onChange={(e) => setIngs(ings.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))} />
              <input aria-label={t.unit} placeholder={t.unit} value={ing.unit} onChange={(e) => setIngs(ings.map((x, j) => (j === i ? { ...x, unit: e.target.value } : x)))} />
              <input aria-label={t.ingredient} placeholder={t.ingredient} value={ing.name} onChange={(e) => setIngs(ings.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
              <div className="row-actions">
                <button type="button" className="icon" aria-label={t.moveUp} onClick={() => setIngs(move(ings, i, -1))}>↑</button>
                <button type="button" className="icon" aria-label={t.moveDown} onClick={() => setIngs(move(ings, i, 1))}>↓</button>
                <button type="button" className="icon" aria-label={t.remove} onClick={() => setIngs(ings.length > 1 ? ings.filter((_, j) => j !== i) : [emptyIng()])}>×</button>
              </div>
            </div>
          ))}
          <button type="button" onClick={() => setIngs([...ings, emptyIng()])}>+ {t.addIngredient}</button>
        </fieldset>

        <fieldset>
          <legend>{t.procedure}</legend>
          {steps.map((s, i) => (
            <div key={i} className="step-row">
              <span className="step-num">{i + 1}.</span>
              <textarea aria-label={`${t.step} ${i + 1}`} rows={2} value={s} onChange={(e) => setSteps(steps.map((x, j) => (j === i ? e.target.value : x)))} />
              <div className="row-actions">
                <button type="button" className="icon" aria-label={t.moveUp} onClick={() => setSteps(move(steps, i, -1))}>↑</button>
                <button type="button" className="icon" aria-label={t.moveDown} onClick={() => setSteps(move(steps, i, 1))}>↓</button>
                <button type="button" className="icon" aria-label={t.remove} onClick={() => setSteps(steps.length > 1 ? steps.filter((_, j) => j !== i) : [''])}>×</button>
              </div>
            </div>
          ))}
          <button type="button" onClick={() => setSteps([...steps, ''])}>+ {t.addStep}</button>
        </fieldset>

        {error && <p className="error">{error}</p>}
        <div className="row gap sticky-actions">
          <button className="primary" disabled={busy}>{busy ? t.saving : t.save}</button>
          <Link to={isNew ? '/' : `/recipes/${id}`} className="button">{t.cancel}</Link>
        </div>
      </form>
    </main>
  )
}
