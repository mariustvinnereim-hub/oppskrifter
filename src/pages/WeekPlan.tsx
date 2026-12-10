import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../supabase'
import { useI18n } from '../i18n'
import { errorText } from '../lists'
import { scaleAmount } from '../format'
import { addDays, diffDays, fromISO, isoWeek, mondayOf, today } from '../week'
import { isHeading, type Household, type Ingredient, type IngredientEntry, type MealPlanEntry } from '../types'
import Modal from '../components/Modal'
import ServingsStepper from '../components/ServingsStepper'
import AddToList, { type Batch } from '../components/AddToList'

interface PlanRecipe {
  id: string
  name: string
  servings: number
}

const MAX_DAYS = 14
const endOf = (e: Pick<MealPlanEntry, 'start_date' | 'days'>) => addDays(e.start_date, e.days - 1)
const clamp99 = (n: number) => Math.min(99, Math.max(1, Math.round(n)))
/** Total servings for the whole dinner. */
const totalOf = (e: MealPlanEntry) => e.servings ?? clamp99(e.servings_per_day * e.days)
/** Keep the servings per day when the number of days changes, e.g. 4 servings over 2 days -> 6 over 3. */
const scaleServings = (servings: number, fromDays: number, toDays: number) => clamp99((servings / fromDays) * toDays)

/** Put overlapping dinners side by side: each gets the first column that is free on its days. */
function assignLanes(entries: MealPlanEntry[]) {
  const sorted = [...entries].sort((a, b) => a.start_date.localeCompare(b.start_date) || b.days - a.days)
  const laneEnds: string[] = []
  const lane = new Map<string, number>()
  for (const e of sorted) {
    let i = laneEnds.findIndex((end) => end < e.start_date)
    if (i === -1) i = laneEnds.push('') - 1
    laneEnds[i] = endOf(e)
    lane.set(e.id, i)
  }
  return { lane, count: Math.max(1, laneEnds.length) }
}

type Drag = { id: string; mode: 'resize' | 'move'; fromRow: number; row: number; moved: boolean }

export default function WeekPlan() {
  const { t, locale } = useI18n()
  const [params, setParams] = useSearchParams()
  const [households, setHouseholds] = useState<Household[] | null>(null)
  const [householdId, setHouseholdId] = useState('')
  const [entries, setEntries] = useState<MealPlanEntry[]>([])
  const [recipes, setRecipes] = useState<PlanRecipe[]>([])
  const [error, setError] = useState('')
  const [drag, setDrag] = useState<Drag | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [addingOn, setAddingOn] = useState<string | null>(null)
  const [shopOpen, setShopOpen] = useState(false)
  const [members, setMembers] = useState(2)
  const rowRefs = useRef<(HTMLDivElement | null)[]>([])
  const suppressClick = useRef(false)

  const param = params.get('uke')
  const weekStart = mondayOf(param && /^\d{4}-\d{2}-\d{2}$/.test(param) ? param : today())
  const weekEnd = addDays(weekStart, 6)
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart])
  const recipeById = useMemo(() => new Map(recipes.map((r) => [r.id, r])), [recipes])

  useEffect(() => {
    Promise.all([
      supabase.from('households').select('*').order('name'),
      supabase.from('recipes').select('id, name, servings').order('name'),
    ]).then(([h, r]) => {
      const hs = (h.data as Household[]) ?? []
      setHouseholds(hs)
      const saved = localStorage.getItem('planHousehold')
      setHouseholdId(hs.find((x) => x.id === saved)?.id ?? hs[0]?.id ?? '')
      setRecipes((r.data as PlanRecipe[]) ?? [])
    })
  }, [])

  const load = useCallback(async () => {
    if (!householdId) return
    // A dinner can start up to 13 days before this week and still reach into it.
    const { data, error } = await supabase.from('meal_plan').select('*').eq('household_id', householdId)
      .gte('start_date', addDays(weekStart, -(MAX_DAYS - 1))).lte('start_date', weekEnd)
    if (error) return setError(errorText(error))
    setEntries(((data as MealPlanEntry[]) ?? []).filter((e) => endOf(e) >= weekStart))
  }, [householdId, weekStart, weekEnd])

  useEffect(() => {
    if (!householdId) return
    load()
    supabase.from('household_members').select('user_id').eq('household_id', householdId).then(({ data }) => setMembers(Math.max(1, data?.length ?? 1)))
    const channel = supabase
      .channel(`plan-${householdId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meal_plan', filter: `household_id=eq.${householdId}` }, () => load())
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'meal_plan' }, () => load())
      .subscribe(() => {})
    const onFocus = () => load()
    window.addEventListener('focus', onFocus)
    return () => {
      supabase.removeChannel(channel)
      window.removeEventListener('focus', onFocus)
    }
  }, [householdId, load])

  async function save(id: string, patch: Partial<MealPlanEntry>) {
    const old = entries.find((e) => e.id === id)
    if (old && (patch.days || patch.servings)) {
      const days = patch.days ?? old.days
      if (patch.days && !patch.servings) patch.servings = scaleServings(totalOf(old), old.days, days)
      patch.servings_per_day = clamp99((patch.servings ?? totalOf(old)) / days)
    }
    setEntries((es) => es.map((e) => (e.id === id ? { ...e, ...patch } : e)))
    const res = await supabase.from('meal_plan').update(patch).eq('id', id)
    if (res.error) {
      setError(errorText(res.error))
      load()
    }
  }

  async function remove(id: string) {
    setEntries((es) => es.filter((e) => e.id !== id))
    setEditing(null)
    const res = await supabase.from('meal_plan').delete().eq('id', id)
    if (res.error) setError(errorText(res.error))
  }

  async function add(date: string, recipe: PlanRecipe | null, title: string, dayCount: number, servings: number) {
    const row = { id: crypto.randomUUID(), household_id: householdId, recipe_id: recipe?.id ?? null, title: recipe ? '' : title.trim(), start_date: date, days: dayCount, servings, servings_per_day: clamp99(servings / dayCount) }
    localStorage.setItem('planDays', String(dayCount))
    setAddingOn(null)
    setEntries((es) => [...es, row])
    const res = await supabase.from('meal_plan').insert(row)
    if (res.error) {
      setError(errorText(res.error))
      load()
    }
  }

  // ---------- Dragging: the bottom edge changes the number of days; with a mouse, the whole bar moves it. ----------
  function rowAt(y: number): number {
    const rects = rowRefs.current.map((r) => r?.getBoundingClientRect())
    for (let i = 0; i < rects.length; i++) if (rects[i] && y < rects[i]!.bottom) return i
    return rects.length - 1
  }

  function startDrag(e: ReactPointerEvent, entry: MealPlanEntry, mode: Drag['mode']) {
    suppressClick.current = false
    if (mode === 'move' && e.pointerType !== 'mouse') return
    if (mode === 'resize') e.stopPropagation()
    e.preventDefault()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    const row = rowAt(e.clientY)
    setDrag({ id: entry.id, mode, fromRow: row, row, moved: false })
  }

  function moveDrag(e: ReactPointerEvent) {
    if (!drag) return
    const row = rowAt(e.clientY)
    if (row !== drag.row) setDrag({ ...drag, row, moved: true })
  }

  function endDrag() {
    if (!drag) return
    const entry = entries.find((x) => x.id === drag.id)
    const preview = entry && previewOf(entry)
    // A mouse drag that moved the dinner should not also open it.
    if (drag.moved && drag.mode === 'move') suppressClick.current = true
    setDrag(null)
    if (entry && preview && (preview.days !== entry.days || preview.start_date !== entry.start_date)) {
      save(entry.id, { days: preview.days, start_date: preview.start_date })
    }
  }

  function previewOf(e: MealPlanEntry): MealPlanEntry {
    if (!drag || drag.id !== e.id) return e
    if (drag.mode === 'move') return { ...e, start_date: addDays(e.start_date, drag.row - drag.fromRow) }
    const endRow = Math.max(drag.row, diffDays(weekStart, e.start_date))
    // Dragging can only shorten a dinner that runs past Sunday down to Sunday's row, so keep the extra days.
    const beyond = Math.max(0, diffDays(weekEnd, endOf(e)))
    const days = endRow - diffDays(weekStart, e.start_date) + 1 + (drag.row === 6 ? beyond : 0)
    return { ...e, days: Math.min(MAX_DAYS, Math.max(1, days)) }
  }

  const { lane, count: lanes } = useMemo(() => assignLanes(entries), [entries])
  const dayName = (d: string) => fromISO(d).toLocaleDateString(locale, { weekday: 'short' }).replace('.', '')
  const dayLong = (d: string) => fromISO(d).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })
  const range = `${fromISO(weekStart).toLocaleDateString(locale, { day: 'numeric', month: 'short' })} – ${fromISO(weekEnd).toLocaleDateString(locale, { day: 'numeric', month: 'short' })}`
  const goWeek = (n: number) => setParams(n === 0 ? {} : { uke: addDays(weekStart, 7 * n) }, { replace: true })
  const isThisWeek = weekStart === mondayOf(today())
  const nameOf = (e: MealPlanEntry) => (e.recipe_id ? recipeById.get(e.recipe_id)?.name ?? '…' : e.title)
  const daysText = (n: number) => `${n} ${n === 1 ? t.dayOne : t.dayMany}`

  // Which (day, column) cells are covered by a dinner, so the rest can offer "+".
  const covered = new Set<string>()
  for (const e of entries) for (let d = 0; d < e.days; d++) covered.add(`${addDays(e.start_date, d)}|${lane.get(e.id)}`)

  if (households === null) return <main className="page narrow"><p className="muted">{t.loading}</p></main>
  if (households.length === 0) return <main className="page narrow stack"><h1>{t.plan}</h1><p className="muted">{t.needHousehold} <Link to="/profile#households">→</Link></p></main>

  const editingEntry = entries.find((e) => e.id === editing) ?? null
  const cookedThisWeek = entries.filter((e) => e.start_date >= weekStart && e.start_date <= weekEnd)

  return (
    <main className="page narrow stack week-plan">
      <div className="row between wrap gap">
        <h1>{t.plan}</h1>
        {households.length > 1 && (
          <select aria-label={t.household} value={householdId} onChange={(e) => { setHouseholdId(e.target.value); localStorage.setItem('planHousehold', e.target.value) }}>
            {households.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
          </select>
        )}
      </div>

      <div className="week-nav">
        <button className="icon" aria-label={t.prevWeek} onClick={() => goWeek(-1)}>‹</button>
        <div className="week-title">
          <strong>{t.week} {isoWeek(weekStart)}</strong>
          <span className="muted small">{range}</span>
        </div>
        <button className="icon" aria-label={t.nextWeek} onClick={() => goWeek(1)}>›</button>
      </div>
      {!isThisWeek && <button className="link small this-week" onClick={() => goWeek(0)}>{t.thisWeek}</button>}
      {error && <p className="error">{error}</p>}

      <div
        className={`plan ${drag ? 'dragging' : ''}`}
        style={{ gridTemplateColumns: `3.25rem repeat(${lanes}, minmax(0, 1fr))` }}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={() => setDrag(null)}
      >
        {days.map((d, i) => {
          const free = Array.from({ length: lanes }, (_, l) => l).filter((l) => !covered.has(`${d}|${l}`))
          return [
            <div key={`line-${d}`} ref={(el) => { rowRefs.current[i] = el }} className={`plan-line ${d === today() ? 'today' : ''}`} style={{ gridRow: i + 1, gridColumn: '1 / -1' }} />,
            <div key={`day-${d}`} className="plan-day" style={{ gridRow: i + 1 }}>
              <span>{dayName(d)}</span>
              <strong>{fromISO(d).getDate()}</strong>
              {free.length === 0 && <button className="icon plan-day-add" aria-label={`${t.addDinnerOn} ${dayLong(d)}`} onClick={() => setAddingOn(d)}>+</button>}
            </div>,
            ...free.map((l) => (
              <button key={`add-${d}-${l}`} className="plan-add" style={{ gridRow: i + 1, gridColumn: l + 2 }} aria-label={`${t.addDinnerOn} ${dayLong(d)}`} onClick={() => setAddingOn(d)}>+</button>
            )),
          ]
        })}

        {entries.map((saved) => {
          const e = previewOf(saved)
          const from = Math.max(0, diffDays(weekStart, e.start_date))
          const to = Math.min(6, diffDays(weekStart, endOf(e)))
          if (to < 0 || from > 6) return null
          const before = e.start_date < weekStart
          const after = endOf(e) > weekEnd
          return (
            <div
              key={e.id}
              className={`plan-bar ${drag?.id === e.id ? 'active' : ''} ${before ? 'cont-before' : ''} ${after ? 'cont-after' : ''}`}
              style={{ gridRow: `${from + 1} / ${to + 2}`, gridColumn: (lane.get(e.id) ?? 0) + 2 }}
              role="button"
              tabIndex={0}
              onPointerDown={(ev) => startDrag(ev, saved, 'move')}
              onClick={() => {
                if (suppressClick.current) suppressClick.current = false
                else setEditing(e.id)
              }}
              onKeyDown={(ev) => (ev.key === 'Enter' || ev.key === ' ') && (ev.preventDefault(), setEditing(e.id))}
            >
              {before && <span className="muted small">↑ {t.continuesFrom}</span>}
              <strong className="plan-name">{nameOf(e)}</strong>
              <span className="muted small">
                {daysText(e.days)}{e.recipe_id ? ` · ${totalOf(e)} ${t.servings.toLowerCase()}` : ''}
              </span>
              {after && <span className="muted small plan-after">↓ {t.continuesNext}</span>}
              <span
                className="plan-handle"
                aria-hidden="true"
                onPointerDown={(ev) => startDrag(ev, saved, 'resize')}
                onClick={(ev) => ev.stopPropagation()}
              />
            </div>
          )
        })}
      </div>

      <p className="muted small">{t.planHelp}</p>
      <button className="primary" onClick={() => setShopOpen(true)}>🛒 {t.weekToList}</button>

      {addingOn && <AddDinner date={addingOn} title={dayLong(addingOn)} recipes={recipes} perDay={members} onAdd={add} onClose={() => setAddingOn(null)} />}
      {editingEntry && (
        <EditDinner
          entry={editingEntry}
          name={nameOf(editingEntry)}
          onChange={(patch) => save(editingEntry.id, patch)}
          onRemove={() => remove(editingEntry.id)}
          onClose={() => setEditing(null)}
        />
      )}
      {shopOpen && <WeekToList open onClose={() => setShopOpen(false)} entries={cookedThisWeek} names={nameOf} dayName={dayName} />}
    </main>
  )
}

function AddDinner({ date, title, recipes, perDay, onAdd, onClose }: {
  date: string
  title: string
  recipes: PlanRecipe[]
  /** Default servings per day: the number of people in the household. */
  perDay: number
  onAdd: (date: string, recipe: PlanRecipe | null, title: string, days: number, servings: number) => void
  onClose: () => void
}) {
  const { t, locale } = useI18n()
  const [q, setQ] = useState('')
  const [days, setDaysState] = useState(() => Math.min(MAX_DAYS, Math.max(1, Number(localStorage.getItem('planDays')) || 1)))
  const [servings, setServings] = useState(() => clamp99(perDay * days))
  const setDays = (n: number) => {
    setServings(scaleServings(servings, days, n))
    setDaysState(n)
  }
  const query = q.trim().toLowerCase()
  const hits = (query ? recipes.filter((r) => r.name.toLowerCase().includes(query)) : recipes).slice(0, 30)

  return (
    <Modal open onClose={onClose} title={t.addDinner}>
      <p className="muted small plan-modal-sub">{title}</p>
      <div className="row between gap">
        <span className="label">{t.days}</span>
        <ServingsStepper value={days} onChange={setDays} max={MAX_DAYS} labels={[`−1 ${t.dayOne}`, t.addDay]} />
      </div>
      <div className="row between gap">
        <span className="label">{t.servings}</span>
        <ServingsStepper value={servings} onChange={setServings} />
      </div>
      <PerDayNote servings={servings} days={days} locale={locale} />
      <form className="row gap" onSubmit={(e) => { e.preventDefault(); if (hits.length === 1) onAdd(date, hits[0], '', days, servings); else if (query) onAdd(date, null, q, days, servings) }}>
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.findRecipe} aria-label={t.findRecipe} />
      </form>
      <ul className="pick-list">
        {hits.map((r) => <li key={r.id}><button className="pick" onClick={() => onAdd(date, r, '', days, servings)}>{r.name}</button></li>)}
        {query && !hits.some((r) => r.name.toLowerCase() === query) && (
          <li><button className="pick pick-text" onClick={() => onAdd(date, null, q, days, servings)}>+ {t.addAsText} «{q.trim()}»</button></li>
        )}
      </ul>
    </Modal>
  )
}

function EditDinner({ entry, name, onChange, onRemove, onClose }: {
  entry: MealPlanEntry
  name: string
  onChange: (patch: Partial<MealPlanEntry>) => void
  onRemove: () => void
  onClose: () => void
}) {
  const { t, locale } = useI18n()
  const total = totalOf(entry)
  return (
    <Modal open onClose={onClose} title={name}>
      {entry.recipe_id && <Link to={`/recipes/${entry.recipe_id}?servings=${total}`} className="small plan-open">{t.openRecipe} →</Link>}
      <label className="row between gap">
        <span>{t.startDay}</span>
        <input type="date" className="plan-date" value={entry.start_date} onChange={(e) => e.target.value && onChange({ start_date: e.target.value })} />
      </label>
      <div className="row between gap">
        <span className="label">{t.days}</span>
        <ServingsStepper value={entry.days} onChange={(days) => onChange({ days })} max={MAX_DAYS} labels={[`−1 ${t.dayOne}`, t.addDay]} />
      </div>
      {entry.recipe_id && (
        <>
          <div className="row between gap">
            <span className="label">{t.servings}</span>
            <ServingsStepper value={total} onChange={(servings) => onChange({ servings })} />
          </div>
          <PerDayNote servings={total} days={entry.days} locale={locale} />
        </>
      )}
      <div className="row between gap">
        <button className="danger" onClick={onRemove}>{t.remove}</button>
        <button className="primary" onClick={onClose}>OK</button>
      </div>
    </Modal>
  )
}

function WeekToList({ open, onClose, entries, names, dayName }: {
  open: boolean
  onClose: () => void
  entries: MealPlanEntry[]
  names: (e: MealPlanEntry) => string
  dayName: (d: string) => string
}) {
  const { t } = useI18n()
  const [ingredients, setIngredients] = useState<Map<string, { servings: number; ingredients: IngredientEntry[] }>>(new Map())
  const [skip, setSkip] = useState<Set<string>>(new Set())
  const withRecipe = entries.filter((e) => e.recipe_id).sort((a, b) => a.start_date.localeCompare(b.start_date))

  useEffect(() => {
    if (!open) return
    const ids = [...new Set(withRecipe.map((e) => e.recipe_id!))]
    if (!ids.length) return
    supabase.from('recipes').select('id, servings, ingredients').in('id', ids).then(({ data }) => {
      setIngredients(new Map((data ?? []).map((r: { id: string; servings: number; ingredients: IngredientEntry[] }) => [r.id, r])))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const batches: Batch[] = withRecipe.filter((e) => !skip.has(e.id)).map((e) => {
    const r = ingredients.get(e.recipe_id!)
    const total = totalOf(e)
    const items = (r?.ingredients ?? []).filter((i): i is Ingredient => !isHeading(i)).map((i) => ({ ...i, amount: scaleAmount(i.amount, r!.servings, total) }))
    return { items, recipeId: e.recipe_id }
  })

  return (
    <AddToList open={open} onClose={onClose} batches={batches} title={t.weekToList}>
      {withRecipe.length === 0 ? (
        <p className="muted">{t.nothingPlanned}</p>
      ) : (
        <>
          <p className="muted small">{t.weekToListHelp}</p>
          <div className="stack plan-checks">
            {withRecipe.map((e) => (
              <label key={e.id} className="check">
                <input type="checkbox" checked={!skip.has(e.id)} onChange={() => setSkip((s) => { const n = new Set(s); if (n.has(e.id)) n.delete(e.id); else n.add(e.id); return n })} />
                <span>{dayName(e.start_date)} · {names(e)} <span className="muted small">({totalOf(e)} {t.servings.toLowerCase()})</span></span>
              </label>
            ))}
          </div>
        </>
      )}
    </AddToList>
  )
}

function PerDayNote({ servings, days, locale }: { servings: number; days: number; locale: string }) {
  const { t } = useI18n()
  const perDay = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(servings / days)
  return <p className="muted small plan-perday">= {perDay} {t.servingsPerDayNote}</p>
}
