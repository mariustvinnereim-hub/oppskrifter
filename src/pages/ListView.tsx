import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'
import { useI18n } from '../i18n'
import { formatAmount, parseIngredientLine } from '../format'
import { addItemsToList } from '../lists'
import type { Household, Profile, ShoppingItem, ShoppingList } from '../types'

export default function ListView() {
  const { id } = useParams()
  const { t, locale } = useI18n()
  const { session } = useAuth()
  const me = session!.user.id
  const navigate = useNavigate()
  const [list, setList] = useState<ShoppingList | null | undefined>(undefined)
  const [household, setHousehold] = useState<Household | null>(null)
  const [members, setMembers] = useState<Profile[]>([])
  const [items, setItems] = useState<ShoppingItem[]>([])
  const [recipeNames, setRecipeNames] = useState<Map<string, string>>(new Map())
  const [text, setText] = useState('')
  const [live, setLive] = useState(false)
  const [showManage, setShowManage] = useState(false)
  const [error, setError] = useState('')

  const loadItems = useCallback(async () => {
    const { data } = await supabase.from('shopping_items').select('*').eq('list_id', id!).order('created_at')
    const rows = (data as ShoppingItem[]) ?? []
    setItems(rows)
    const ids = [...new Set(rows.map((r) => r.recipe_id).filter(Boolean))] as string[]
    if (ids.length) {
      const { data: rs } = await supabase.from('recipes').select('id, name').in('id', ids)
      setRecipeNames(new Map((rs ?? []).map((r: { id: string; name: string }) => [r.id, r.name])))
    }
  }, [id])

  useEffect(() => {
    supabase.from('shopping_lists').select('*').eq('id', id!).maybeSingle().then(async ({ data }) => {
      setList(data as ShoppingList | null)
      if (!data) return
      const [h, m] = await Promise.all([
        supabase.from('households').select('*').eq('id', data.household_id).maybeSingle(),
        supabase.from('household_members').select('profiles(id, display_name, default_servings)').eq('household_id', data.household_id),
      ])
      setHousehold(h.data as Household | null)
      setMembers(((m.data ?? []) as unknown as { profiles: Profile }[]).map((x) => x.profiles).filter(Boolean))
    })
    loadItems()

    // Live updates: refetch whenever anyone changes an item in this list.
    const channel = supabase
      .channel(`list-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shopping_items', filter: `list_id=eq.${id}` }, () => loadItems())
      // Deletes cannot be filtered by list, so refetch on any delete.
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'shopping_items' }, () => loadItems())
      .subscribe((status) => setLive(status === 'SUBSCRIBED'))
    const onFocus = () => loadItems()
    window.addEventListener('focus', onFocus)
    return () => {
      supabase.removeChannel(channel)
      window.removeEventListener('focus', onFocus)
    }
  }, [id, loadItems])

  async function add(e: FormEvent) {
    e.preventDefault()
    const lines = text.split(/\n|;/).map((l) => l.trim()).filter(Boolean)
    if (!lines.length) return
    try {
      await addItemsToList(id!, lines.map(parseIngredientLine))
      setText('')
      loadItems()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  async function toggle(item: ShoppingItem) {
    setItems(items.map((i) => (i.id === item.id ? { ...i, checked: !i.checked } : i)))
    await supabase.from('shopping_items').update({ checked: !item.checked }).eq('id', item.id)
  }

  async function removeItem(item: ShoppingItem) {
    setItems(items.filter((i) => i.id !== item.id))
    await supabase.from('shopping_items').delete().eq('id', item.id)
  }

  async function clearChecked() {
    setItems(items.filter((i) => !i.checked))
    await supabase.from('shopping_items').delete().eq('list_id', id!).eq('checked', true)
  }

  async function rename() {
    const name = prompt(t.listName, list!.name)?.trim()
    if (!name) return
    const res = await supabase.from('shopping_lists').update({ name }).eq('id', id!)
    if (res.error) return setError(res.error.message)
    setList({ ...list!, name })
  }

  async function transfer(owner_id: string) {
    const res = await supabase.from('shopping_lists').update({ owner_id }).eq('id', id!)
    if (res.error) return setError(res.error.message)
    setList({ ...list!, owner_id })
  }

  async function deleteList() {
    if (!confirm(t.confirmDeleteList)) return
    const res = await supabase.from('shopping_lists').delete().eq('id', id!)
    if (res.error) return setError(res.error.message)
    navigate('/lists')
  }

  if (list === undefined) return <main className="page narrow"><p className="muted">{t.loading}</p></main>
  if (list === null) return <main className="page narrow"><p>{t.notFound}</p><Link to="/lists">← {t.lists}</Link></main>

  const canManage = list.owner_id === me || household?.owner_id === me
  const open = items.filter((i) => !i.checked)
  const done = items.filter((i) => i.checked)
  const ownerName = members.find((m) => m.id === list.owner_id)?.display_name

  const row = (item: ShoppingItem) => (
    <li key={item.id} className={item.checked ? 'checked' : ''}>
      <label className="item">
        <input type="checkbox" checked={item.checked} onChange={() => toggle(item)} />
        <span className="item-text">
          {item.amount !== null && <strong>{formatAmount(Number(item.amount), locale)} {item.unit} </strong>}
          {item.amount === null && item.unit && <strong>{item.unit} </strong>}
          {item.name}
          {item.recipe_id && recipeNames.get(item.recipe_id) && <span className="muted small item-recipe">{recipeNames.get(item.recipe_id)}</span>}
        </span>
      </label>
      <button className="icon" aria-label={t.remove} onClick={() => removeItem(item)}>×</button>
    </li>
  )

  return (
    <main className="page narrow stack shopping">
      <div className="row between gap wrap">
        <Link to="/lists" className="muted">← {t.lists}</Link>
        <span className={`live small ${live ? 'on' : ''}`}>● {t.live}</span>
      </div>
      <div>
        <h1>{list.name}</h1>
        <p className="muted small">{household?.name}{ownerName ? ` · ${t.owner}: ${ownerName}` : ''}</p>
      </div>

      <form onSubmit={add} className="row gap add-item">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t.addItem} aria-label={t.addItem} />
        <button className="primary">{t.add}</button>
      </form>
      {error && <p className="error">{error}</p>}

      {open.length === 0 && done.length === 0 ? <p className="muted empty">{t.emptyList}</p> : <ul className="items">{open.map(row)}</ul>}

      {done.length > 0 && (
        <details className="done-items">
          <summary className="row between">
            <span>{t.checkedItems} ({done.length})</span>
          </summary>
          <ul className="items">{done.map(row)}</ul>
          <button className="link small" onClick={clearChecked}>{t.clearChecked}</button>
        </details>
      )}

      {canManage && (
        <section className="panel stack">
          <button className="link" onClick={() => setShowManage(!showManage)}>{t.manage}</button>
          {showManage && (
            <>
              <button onClick={rename}>{t.rename}</button>
              <label>
                {t.transferTo}
                <select value={list.owner_id} onChange={(e) => transfer(e.target.value)}>
                  {members.map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}
                </select>
              </label>
              <button className="danger" onClick={deleteList}>{t.delete}</button>
            </>
          )}
        </section>
      )}
    </main>
  )
}
