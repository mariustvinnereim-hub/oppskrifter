import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { imageUrl, supabase } from '../supabase'
import { useAuth } from '../auth'
import { useI18n } from '../i18n'
import type { Profile, Recipe } from '../types'

type ListRecipe = Pick<Recipe, 'id' | 'owner_id' | 'name' | 'tags' | 'image_path' | 'updated_at'>

export default function RecipeList() {
  const { t, locale } = useI18n()
  const { session } = useAuth()
  const me = session!.user.id
  const [params, setParams] = useSearchParams()
  const [recipes, setRecipes] = useState<ListRecipe[] | null>(null)
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [error, setError] = useState('')

  const scope = params.get('scope') === 'all' ? 'all' : 'mine'
  const q = params.get('q') ?? ''
  const user = params.get('user') ?? ''
  const activeTags = params.getAll('tag')

  useEffect(() => {
    Promise.all([
      supabase.from('recipes').select('id, owner_id, name, tags, image_path, updated_at').order('name'),
      supabase.from('profiles').select('id, display_name, default_servings').order('display_name'),
    ]).then(([r, p]) => {
      if (r.error) setError(r.error.message)
      setRecipes((r.data as ListRecipe[]) ?? [])
      setProfiles((p.data as Profile[]) ?? [])
    })
  }, [])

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
        activeTags.every((tag) => r.tags.includes(tag)),
    )
  }, [inScope, q, activeTags])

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

  const hasFilters = q || user || activeTags.length > 0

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
      </div>

      {allTags.length > 0 && (
        <div className="chips">
          {allTags.map((tag) => (
            <button key={tag} className="chip" aria-pressed={activeTags.includes(tag)} onClick={() => toggleTag(tag)}>{tag}</button>
          ))}
          {hasFilters && <button className="link small" onClick={() => update((p) => { p.delete('q'); p.delete('user'); p.delete('tag') })}>{t.clearFilters}</button>}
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
                    <h3>{r.name}</h3>
                    {scope === 'all' && <p className="muted small">{t.by} {nameOf.get(r.owner_id) ?? '?'}</p>}
                    {r.tags.length > 0 && <p className="tags small">{r.tags.join(' · ')}</p>}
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
