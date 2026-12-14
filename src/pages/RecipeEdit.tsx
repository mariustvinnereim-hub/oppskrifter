import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { imageUrl, IMAGE_BUCKET, supabase } from '../supabase'
import { useAuth } from '../auth'
import { useI18n } from '../i18n'
import { errorText } from '../lists'
import { clampServings, formatAmount, normalizeTag, parseAmount, parseIngredientLine } from '../format'
import { resizeImage } from '../image'
import ServingsStepper from '../components/ServingsStepper'
import UnitSelect from '../components/UnitSelect'
import { isHeading, type Recipe } from '../types'
import { convertStepText, isImperial, normalizeUnit, toMetric } from '../units'

// A row with heading=true is a subheading; its text is kept in `name` / `text`.
// `from` is what the row held before it was converted to metric, for the undo hint.
// `keep` means the user undid a conversion, so the row is left as it is.
interface IngRow { amount: string; unit: string; name: string; heading?: boolean; from?: { amount: string; unit: string }; keep?: boolean }
interface StepRow { text: string; heading?: boolean; from?: string; keep?: boolean }
const emptyIng = (): IngRow => ({ amount: '', unit: '', name: '' })
const emptyStep = (): StepRow => ({ text: '' })
const headingFromImport = (s: string): StepRow => (s.startsWith('## ') ? { text: s.slice(3), heading: true } : convertStep({ text: s }))

/** Convert a row in a US/imperial unit to metric, remembering the original for undo. */
function convertIng(row: IngRow, locale: string): IngRow {
  if (row.heading || row.keep || !isImperial(row.unit)) return row
  const n = parseAmount(row.amount)
  if (n === null) return row
  const m = toMetric(n, row.unit, row.name)!
  return { ...row, amount: formatAmount(m.amount, locale), unit: m.unit, from: { amount: row.amount, unit: row.unit } }
}

/** A converted cup may become grams once the name says it is flour, sugar etc., so convert again from the original. */
function reconvertIng(row: IngRow, locale: string): IngRow {
  if (!row.from || row.keep) return row
  const again = convertIng({ ...row, amount: row.from.amount, unit: row.from.unit, from: undefined }, locale)
  const before = convertIng({ ...row, amount: row.from.amount, unit: row.from.unit, name: '', from: undefined }, locale)
  // Only when the user hasn't changed the converted amount or unit since.
  return row.amount === before.amount && row.unit === before.unit ? again : row
}

function convertStep(row: StepRow): StepRow {
  if (row.heading || row.keep) return row
  const text = convertStepText(row.text)
  return text === row.text ? row : { ...row, text, from: row.from ?? row.text }
}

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
  const { session } = useAuth()
  const me = session!.user.id
  const navigate = useNavigate()

  const [loaded, setLoaded] = useState(isNew)
  const [name, setName] = useState('')
  const [servings, setServings] = useState(6)
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState('')
  const [ings, setIngs] = useState<IngRow[]>([emptyIng()])
  const [steps, setSteps] = useState<StepRow[]>([emptyStep()])
  const [description, setDescription] = useState('')
  const [imagePath, setImagePath] = useState<string | null>(null)
  const [newImage, setNewImage] = useState<File | null>(null)
  const [removeImage, setRemoveImage] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  const [knownTags, setKnownTags] = useState<string[]>([])
  const [prep, setPrep] = useState('')
  const [cook, setCook] = useState('')
  const [sourceUrl, setSourceUrl] = useState<string | null>(null)
  const [importUrl, setImportUrl] = useState('')
  const [importMsg, setImportMsg] = useState('')
  const [importing, setImporting] = useState(false)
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
      setIngs(r.ingredients.length ? r.ingredients.map((x) => (isHeading(x) ? { amount: '', unit: '', name: x.heading, heading: true } : convertIng({ amount: formatAmount(x.amount, locale), unit: normalizeUnit(x.unit), name: x.name }, locale))) : [emptyIng()])
      setSteps(r.steps.length ? r.steps.map((s) => (isHeading(s) ? { text: s.heading, heading: true } : convertStep({ text: s }))) : [emptyStep()])
      setDescription(r.description ?? '')
      setImagePath(r.image_path)
      setPrep(r.prep_minutes ? String(r.prep_minutes) : '')
      setCook(r.cook_minutes ? String(r.cook_minutes) : '')
      setSourceUrl(r.source_url)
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

  const setIng = (i: number, patch: Partial<IngRow>) => setIngs((prev) => prev.map((x, j) => (j === i ? { ...x, ...patch } : x)))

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

  async function importRecipe() {
    setImporting(true)
    setImportMsg('')
    const { data, error } = await supabase.functions.invoke('import-recipe', { body: { url: importUrl.trim() } })
    setImporting(false)
    if (error || !data || data.error) {
      let detail = data?.error ?? error?.message ?? ''
      try {
        const ctx = (error as { context?: Response })?.context
        if (ctx?.status === 404) detail = t.importNotSetUp
        else if (ctx) detail = (await ctx.json()).error ?? detail
      } catch { /* keep detail */ }
      return setImportMsg(detail || t.importNotSetUp)
    }
    if (data.name) setName(data.name)
    if (data.servings) setServings(clampServings(data.servings))
    setPrep(data.prep_minutes ? String(data.prep_minutes) : '')
    setCook(data.cook_minutes ? String(data.cook_minutes) : '')
    const lines: string[] = data.ingredients ?? []
    setIngs(lines.length ? lines.map((l) => {
      if (l.startsWith('## ')) return { amount: '', unit: '', name: l.slice(3), heading: true }
      const p = parseIngredientLine(l)
      return convertIng({ amount: formatAmount(p.amount, locale), unit: p.unit, name: p.name }, locale)
    }) : [emptyIng()])
    setSteps(data.steps?.length ? (data.steps as string[]).map(headingFromImport) : [emptyStep()])
    if (data.description) setDescription(data.description)
    setTags([...new Set([...tags, ...((data.tags ?? []) as string[]).map(normalizeTag)])].filter(Boolean))
    setSourceUrl(data.source_url)
    if (data.image) {
      const blob = await (await fetch(data.image)).blob()
      setNewImage(new File([blob], 'import', { type: blob.type }))
      setRemoveImage(false)
    }
    setImportMsg(t.importDone)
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
        description: description.trim() || null,
        ingredients: ings
          .filter((x) => x.name.trim() || (!x.heading && x.amount.trim()))
          .map((x) => convertIng(x, locale))
          .map((x) => (x.heading ? { heading: x.name.trim() } : { amount: parseAmount(x.amount), unit: x.unit.trim(), name: x.name.trim() })),
        steps: steps
          .map(convertStep)
          .filter((s) => s.text.trim())
          .map((s) => (s.heading ? { heading: s.text.trim() } : s.text.trim())),
        image_path: path,
        prep_minutes: prep ? Math.max(0, Math.round(Number(prep))) || null : null,
        cook_minutes: cook ? Math.max(0, Math.round(Number(cook))) || null : null,
        source_url: sourceUrl,
      }
      const res = isNew ? await supabase.from('recipes').insert(row) : await supabase.from('recipes').update(row).eq('id', recipeId)
      if (res.error) throw res.error
      if (imagePath && imagePath !== path) await supabase.storage.from(IMAGE_BUCKET).remove([imagePath])
      navigate(`/recipes/${recipeId}`, { replace: true })
    } catch (err) {
      setError(errorText(err))
      setBusy(false)
    }
  }

  if (!loaded) return <main className="page narrow"><p className="muted">{t.loading}</p></main>

  const currentImg = preview ?? (removeImage ? null : imageUrl(imagePath))

  return (
    <main className="page narrow">
      {isNew && (
        <div className="import field">
          <label htmlFor="import-url" className="label">{t.importFromLink}</label>
          <div className="row gap">
            <input id="import-url" type="url" placeholder={t.importPlaceholder} value={importUrl} onChange={(e) => setImportUrl(e.target.value)} />
            <button type="button" disabled={!importUrl.trim() || importing} onClick={importRecipe}>{importing ? t.importing : t.importFromLink.split(' ')[0]}</button>
          </div>
          {importMsg && <p className={importMsg === t.importDone ? 'notice' : 'error'}>{importMsg}</p>}
        </div>
      )}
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

        <label>
          {t.description}
          <textarea rows={3} value={description} placeholder={t.descriptionPlaceholder} onChange={(e) => setDescription(e.target.value)} />
        </label>

        <div className="row gap wrap times-edit">
          <label>
            {t.prepTime}
            <input type="number" inputMode="numeric" min={0} value={prep} onChange={(e) => setPrep(e.target.value)} />
          </label>
          <label>
            {t.cookTime}
            <input type="number" inputMode="numeric" min={0} value={cook} onChange={(e) => setCook(e.target.value)} />
          </label>
        </div>

        <fieldset>
          <legend>{t.ingredients}</legend>
          {ings.map((ing, i) => ing.heading ? (
            <div key={i} className="heading-row">
              <input className="heading-input" aria-label={t.headingPlaceholder} placeholder={t.headingPlaceholder} value={ing.name} onChange={(e) => setIngs(ings.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
              <div className="row-actions">
                <button type="button" className="icon" aria-label={t.moveUp} onClick={() => setIngs(move(ings, i, -1))}>↑</button>
                <button type="button" className="icon" aria-label={t.moveDown} onClick={() => setIngs(move(ings, i, 1))}>↓</button>
                <button type="button" className="icon" aria-label={t.remove} onClick={() => setIngs(ings.length > 1 ? ings.filter((_, j) => j !== i) : [emptyIng()])}>×</button>
              </div>
            </div>
          ) : (
            <div key={i} className="ing-row">
              <input aria-label={t.amount} placeholder={t.amount} inputMode="decimal" value={ing.amount} onChange={(e) => setIng(i, { amount: e.target.value, from: undefined })} onBlur={() => setIng(i, convertIng(ing, locale))} />
              <UnitSelect value={ing.unit} onChange={(unit) => setIng(i, convertIng({ ...ing, unit, from: undefined, keep: false }, locale))} />
              <input aria-label={t.ingredient} placeholder={t.ingredient} value={ing.name} onChange={(e) => setIng(i, { name: e.target.value })} onBlur={() => setIng(i, reconvertIng(ing, locale))} />
              <div className="row-actions">
                <button type="button" className="icon" aria-label={t.moveUp} onClick={() => setIngs(move(ings, i, -1))}>↑</button>
                <button type="button" className="icon" aria-label={t.moveDown} onClick={() => setIngs(move(ings, i, 1))}>↓</button>
                <button type="button" className="icon" aria-label={t.remove} onClick={() => setIngs(ings.length > 1 ? ings.filter((_, j) => j !== i) : [emptyIng()])}>×</button>
              </div>
              {ing.from && (
                <p className="convert-hint">
                  {t.convertedFrom} {ing.from.amount} {ing.from.unit}
                  <button type="button" className="link" onClick={() => setIng(i, { amount: ing.from!.amount, unit: ing.from!.unit, from: undefined, keep: true })}>{t.undo}</button>
                </p>
              )}
            </div>
          ))}
          <div className="row gap wrap">
            <button type="button" onClick={() => setIngs([...ings, emptyIng()])}>+ {t.addIngredient}</button>
            <button type="button" onClick={() => setIngs([...ings, { ...emptyIng(), heading: true }])}>+ {t.addHeading}</button>
          </div>
        </fieldset>

        <fieldset>
          <legend>{t.procedure}</legend>
          {(() => {
            let n = 0
            return steps.map((s, i) => {
              if (s.heading) n = 0
              else n += 1
              const set = (text: string) => setSteps(steps.map((x, j) => (j === i ? { ...x, text, from: undefined } : x)))
              const actions = (
                <div className="row-actions">
                  <button type="button" className="icon" aria-label={t.moveUp} onClick={() => setSteps(move(steps, i, -1))}>↑</button>
                  <button type="button" className="icon" aria-label={t.moveDown} onClick={() => setSteps(move(steps, i, 1))}>↓</button>
                  <button type="button" className="icon" aria-label={t.remove} onClick={() => setSteps(steps.length > 1 ? steps.filter((_, j) => j !== i) : [emptyStep()])}>×</button>
                </div>
              )
              return s.heading ? (
                <div key={i} className="heading-row">
                  <input className="heading-input" aria-label={t.headingPlaceholder} placeholder={t.headingPlaceholder} value={s.text} onChange={(e) => set(e.target.value)} />
                  {actions}
                </div>
              ) : (
                <div key={i} className="step-row">
                  <span className="step-num">{n}.</span>
                  <textarea aria-label={`${t.step} ${n}`} rows={2} value={s.text} onChange={(e) => set(e.target.value)} onBlur={() => setSteps(steps.map((x, j) => (j === i ? convertStep(x) : x)))} />
                  {actions}
                  {s.from && (
                    <p className="convert-hint">
                      {t.convertedToMetric}
                      <button type="button" className="link" onClick={() => setSteps(steps.map((x, j) => (j === i ? { ...x, text: s.from!, from: undefined, keep: true } : x)))}>{t.undo}</button>
                    </p>
                  )}
                </div>
              )
            })
          })()}
          <div className="row gap wrap">
            <button type="button" onClick={() => setSteps([...steps, emptyStep()])}>+ {t.addStep}</button>
            <button type="button" onClick={() => setSteps([...steps, { text: '', heading: true }])}>+ {t.addHeading}</button>
          </div>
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
