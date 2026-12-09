import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'
import { useI18n } from '../i18n'
import type { Household, ShoppingList } from '../types'

export default function Lists() {
  const { t } = useI18n()
  const { session } = useAuth()
  const me = session!.user.id
  const [households, setHouseholds] = useState<Household[] | null>(null)
  const [lists, setLists] = useState<ShoppingList[]>([])
  const [counts, setCounts] = useState<Map<string, number>>(new Map())
  const [newHousehold, setNewHousehold] = useState('')
  const [newList, setNewList] = useState<Record<string, string>>({})
  const [error, setError] = useState('')

  async function load() {
    const [h, l, i] = await Promise.all([
      supabase.from('households').select('*').order('name'),
      supabase.from('shopping_lists').select('*').order('name'),
      supabase.from('shopping_items').select('list_id').eq('checked', false),
    ])
    if (h.error) setError(h.error.message)
    setHouseholds((h.data as Household[]) ?? [])
    setLists((l.data as ShoppingList[]) ?? [])
    const c = new Map<string, number>()
    ;(i.data ?? []).forEach((x: { list_id: string }) => c.set(x.list_id, (c.get(x.list_id) ?? 0) + 1))
    setCounts(c)
  }

  useEffect(() => {
    load()
  }, [])

  async function createHousehold(e: FormEvent) {
    e.preventDefault()
    const res = await supabase.from('households').insert({ name: newHousehold.trim(), owner_id: me })
    if (res.error) return setError(res.error.message)
    setNewHousehold('')
    load()
  }

  async function createList(e: FormEvent, householdId: string) {
    e.preventDefault()
    const res = await supabase.from('shopping_lists').insert({ name: newList[householdId].trim(), household_id: householdId, owner_id: me })
    if (res.error) return setError(res.error.message)
    setNewList({ ...newList, [householdId]: '' })
    load()
  }

  return (
    <main className="page narrow stack">
      <h1>{t.lists}</h1>
      {error && <p className="error">{error}</p>}
      {households === null ? (
        <p className="muted">{t.loading}</p>
      ) : (
        <>
          {households.length === 0 && <p className="muted">{t.noHouseholds}</p>}
          {households.map((h) => (
            <section key={h.id} className="panel stack">
              <div className="row between gap">
                <h2>{h.name}</h2>
                <Link to={`/households/${h.id}`} className="muted small">{t.manage} →</Link>
              </div>
              <ul className="list-links">
                {lists.filter((l) => l.household_id === h.id).map((l) => (
                  <li key={l.id}>
                    <Link to={`/lists/${l.id}`}>
                      <span>🛒 {l.name}</span>
                      <span className="badge">{counts.get(l.id) ?? 0}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <form className="row gap" onSubmit={(e) => createList(e, h.id)}>
                <input required placeholder={t.listName} value={newList[h.id] ?? ''} onChange={(e) => setNewList({ ...newList, [h.id]: e.target.value })} />
                <button>+ {t.newList}</button>
              </form>
            </section>
          ))}
          <form className="stack panel" onSubmit={createHousehold}>
            <label>
              {t.newHousehold}
              <input required placeholder={t.householdName} value={newHousehold} onChange={(e) => setNewHousehold(e.target.value)} />
            </label>
            <p className="muted small">{t.householdHelp}</p>
            <button className={households.length === 0 ? 'primary' : ''}>+ {t.newHousehold}</button>
          </form>
        </>
      )}
    </main>
  )
}
