import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../supabase'
import { useI18n } from '../i18n'
import { formatAmount, parseIngredientLine } from '../format'
import { addItemsToList, errorText, myLists, type ListOption } from '../lists'
import ListPicker, { NEW_LIST } from '../components/ListPicker'
import NewListForm from '../components/NewListForm'
import type { Household, Profile, ShoppingItem, ShoppingList } from '../types'

export default function ListView() {
  const { id } = useParams()
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const [list, setList] = useState<ShoppingList | null | undefined>(undefined)
  const [household, setHousehold] = useState<Household | null>(null)
  const [members, setMembers] = useState<Profile[]>([])
  const [items, setItems] = useState<ShoppingItem[]>([])
  const [recipeNames, setRecipeNames] = useState<Map<string, string>>(new Map())
  const [text, setText] = useState('')
  const [live, setLive] = useState(false)
  const [lists, setLists] = useState<ListOption[]>([])
  const [creating, setCreating] = useState(false)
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
        supabase.from('household_members').select('profiles(id, display_name)').eq('household_id', data.household_id),
      ])
      setHousehold(h.data as Household | null)
      setMembers(((m.data ?? []) as unknown as { profiles: Profile }[]).map((x) => x.profiles).filter(Boolean))
    })
    loadItems()
    myLists().then(setLists)
    setCreating(false)
    if (id) localStorage.setItem('lastList', id)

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
      setError(errorText(err))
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


  if (list === undefined) return <main className="page narrow"><p className="muted">{t.loading}</p></main>
  if (list === null) return <main className="page narrow"><p>{t.notFound}</p><Link to="/profile">← {t.profile}</Link></main>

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
      <div className="list-head stack">
        <div className="row gap">
          <ListPicker id="list-switch" lists={lists.length ? lists : [{ id: list.id, name: list.name, household_id: list.household_id, household_name: household?.name ?? '' }]} value={creating ? NEW_LIST : list.id} onChange={(v) => (v === NEW_LIST ? setCreating(true) : navigate(`/lists/${v}`))} />
          <span className={`live small ${live ? 'on' : ''}`} title={t.live}>●</span>
        </div>
        {creating && <NewListForm onCreated={(nid) => navigate(`/lists/${nid}`)} onCancel={() => setCreating(false)} />}
        <p className="muted small">{ownerName ? `${t.owner}: ${ownerName} · ` : ''}<Link to={`/lists/${list.id}/settings`}>{t.settings}</Link></p>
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
    </main>
  )
}
