import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { imageUrl, supabase } from '../supabase'
import { useAuth } from '../auth'
import { useI18n } from '../i18n'
import { formatMinutes } from '../format'
import Stars from '../components/Stars'
import type { Profile, Recipe, RecipeMark } from '../types'

type ListRecipe = Pick<Recipe, 'id' | 'owner_id' | 'name' | 'tags' | 'image_path' | 'updated_at' | 'prep_minutes' | 'cook_minutes'>

const TIME_LIMITS = ['15', '30', '60', 'over60'] as const
const totalTime = (r: ListRecipe) => (r.prep_minutes ?? 0) + (r.cook_minutes ?? 0)

export default function RecipeList() {
  const { t, locale } = useI18n()
  const { session } = useAuth()
  const me = session!.user.id
  const [params, setParams] = useSearchParams()
  const [recipes, setRecipes] = useState<ListRecipe[] | null>(null)
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [error, setError] = useState('')
  const [marks, setMarks] = useState<Map<string, RecipeMark>>(new Map())

  const scope = params.get('scope') === 'all' ? 'all' : 'mine'
  const q = params.get('q') ?? ''
  const user = params.get('user') ?? ''
  const activeTags = params.getAll('tag')
  const favOnly = params.get('fav') === '1'
  const time = params.get('time') ?? ''

  useEffect(() => {
    Promise.all([
      supabase.from('recipes').select('id, owner_id, name, tags, image_path, updated_at, prep_minutes, cook_minutes').order('name'),
      supabase.from('profiles').select('id, display_name, default_servings').order('display_name'),
      supabase.from('recipe_marks').select('*').eq('user_id', me),
    ]).then(([r, p, m]) => {
      setMarks(new Map(((m.data as RecipeMark[]) ?? []).map((x) => [x.recipe_id, x])))
      if (r.error) setError(r.error.message)
      setRecipes((r.data as ListRecipe[]) ?? [])
      setProfiles((p.data as Profile[]) ?? [])
    })
  }, [me])

  const nameOf = useMemo(() => new Map(profiles.map((p) => [p.id, p.display_name])), [profiles])

  const inScope = useMemo(() => {
    if (!recipes) return []
    if (scope === 'mine') return recipes.filter((r) => r.owner_id === me)
    return user ? recipes.filter((r) => r.owner_id === user) : recipes
  }, [recipes, scope, user, me])

  const allTags = useMemo(() => {
    const s = new Set<string>()
    inScope.forEach((r) => r.tags.forEach((tag) => s.add(tag)))
    return [...s].sort((a, b) => a.localeCompare(b, locale))
  }, [inScope, locale])

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return inScope.filter(
      (r) =>
        (!needle || r.name.toLowerCase().includes(needle) || r.tags.some((tag) => tag.includes(needle))) &&
        activeTags.every((tag) => r.tags.includes(tag)) &&
        (!favOnly || marks.get(r.id)?.favorite) &&
        (!time || (time === 'over60' ? totalTime(r) > 60 : totalTime(r) > 0 && totalTime(r) <= Number(time))),
    )
  }, [inScope, q, activeTags, favOnly, time, marks])

  function update(fn: (p: URLSearchParams) => void) {
    const next = new URLSearchParams(params)
    fn(next)
    setParams(next, { replace: true })
  }

  function toggleTag(tag: string) {
    update((p) => {
      const tags = p.getAll('tag')
      p.delete('tag')
      const next = tags.includes(tag) ? tags.filter((x) => x !== tag) : [...tags, tag]
      next.forEach((x) => p.append('tag', x))
    })
  }

  const hasFilters = q || user || activeTags.length > 0 || favOnly || time

  return (
    <main className="page">
      <div className="row between wrap gap">
        <div className="segmented" role="tablist">
          <button role="tab" aria-selected={scope === 'mine'} onClick={() => update((p) => { p.delete('scope'); p.delete('user') })}>{t.mine}</button>
          <button role="tab" aria-selected={scope === 'all'} onClick={() => update((p) => p.set('scope', 'all'))}>{t.everyone}</button>
        </div>
        <Link to="/recipes/new" className="button primary">+ {t.newRecipe}</Link>
      </div>

      <div className="filters">
        <input type="search" placeholder={t.search} value={q} onChange={(e) => update((p) => (e.target.value ? p.set('q', e.target.value) : p.delete('q')))} />
        {scope === 'all' && (
          <select value={user} onChange={(e) => update((p) => (e.target.value ? p.set('user', e.target.value) : p.delete('user')))}>
            <option value="">{t.allUsers}</option>
            {profiles.map((p) => <option key={p.id} value={p.id}>{p.display_name}</option>)}
          </select>
        )}
        <select value={time} aria-label={t.total} onChange={(e) => update((p) => (e.target.value ? p.set('time', e.target.value) : p.delete('time')))}>
          <option value="">⏱ {t.anyTime}</option>
          {TIME_LIMITS.map((l) => <option key={l} value={l}>{l === 'over60' ? t.overHour : `${t.upTo} ${l} ${t.minutes}`}</option>)}
        </select>
      </div>

      {(allTags.length > 0 || marks.size > 0) && (
        <div className="chips">
          <button className="chip" aria-pressed={favOnly} onClick={() => update((p) => (favOnly ? p.delete('fav') : p.set('fav', '1')))}>♥ {t.favorites}</button>
          {allTags.map((tag) => (
            <button key={tag} className="chip" aria-pressed={activeTags.includes(tag)} onClick={() => toggleTag(tag)}>{tag}</button>
          ))}
          {hasFilters && <button className="link small" onClick={() => update((p) => { ['q', 'user', 'tag', 'fav', 'time'].forEach((k) => p.delete(k)) })}>{t.clearFilters}</button>}
        </div>
      )}

      {error && <p className="error">{error}</p>}
      {recipes === null ? (
        <p className="muted">{t.loading}</p>
      ) : shown.length === 0 ? (
        <p className="muted empty">{inScope.length === 0 && !hasFilters ? t.noRecipes : t.noMatches}</p>
      ) : (
        <ul className="grid">
          {shown.map((r) => {
            const img = imageUrl(r.image_path)
            return (
              <li key={r.id}>
                <Link to={`/recipes/${r.id}`} className="card">
                  <div className="thumb">{img ? <img src={img} alt="" loading="lazy" /> : <span aria-hidden>🍽</span>}</div>
                  <div className="card-body">
                    <h3>{r.name}{marks.get(r.id)?.favorite && <span className="fav-mark" aria-label={t.favorite}> ♥</span>}</h3>
                    {scope === 'all' && <p className="muted small">{t.by} {nameOf.get(r.owner_id) ?? '?'}</p>}
                    {r.tags.length > 0 && <p className="tags small">{r.tags.join(' · ')}</p>}
                    {(totalTime(r) > 0 || marks.get(r.id)?.rating) && (
                      <p className="small row between card-foot">
                        <span className="muted">{totalTime(r) > 0 ? `⏱ ${formatMinutes(totalTime(r))}` : ''}</span>
                        {marks.get(r.id)?.rating ? <Stars value={marks.get(r.id)!.rating} /> : null}
                      </p>
                    )}
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}
