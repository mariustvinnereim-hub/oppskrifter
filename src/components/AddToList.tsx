import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth'
import { useI18n } from '../i18n'
import { addItemsToList, errorText, myLists, type ListOption } from '../lists'
import type { Ingredient } from '../types'
import type { ReactNode } from 'react'
import Modal from './Modal'
import ListPicker, { NEW_LIST } from './ListPicker'
import NewListForm from './NewListForm'

export interface Batch {
  items: Ingredient[]
  recipeId: string | null
}

/** Add one recipe's ingredients (items + recipeId), or several recipes at once (batches), to a shopping list. */
export default function AddToList({ open, onClose, items, recipeId, batches, title, children }: {
  open: boolean
  onClose: () => void
  items?: Ingredient[]
  recipeId?: string
  batches?: Batch[]
  title?: string
  children?: ReactNode
}) {
  const all: Batch[] = batches ?? [{ items: items ?? [], recipeId: recipeId ?? null }]
  const count = all.reduce((n, b) => n + b.items.filter((i) => i.name.trim()).length, 0)
  const { t } = useI18n()
  const { profile } = useAuth()
  const [lists, setLists] = useState<ListOption[] | null>(null)
  const [listId, setListId] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  async function load(select?: string) {
    const l = await myLists()
    setLists(l)
    const preferred = [select, profile?.default_list_id, localStorage.getItem('lastList')].find((id) => id && l.some((x) => x.id === id))
    setListId(preferred ?? l[0]?.id ?? '')
  }

  useEffect(() => {
    if (!open) return
    setMsg('')
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  async function add() {
    setBusy(true)
    try {
      // One recipe at a time keeps the recipe name on each item; same items still merge.
      for (const b of all) if (b.items.length) await addItemsToList(listId, b.items, b.recipeId)
      localStorage.setItem('lastList', listId)
      setMsg(t.addedToList)
    } catch (e) {
      setMsg(errorText(e))
    }
    setBusy(false)
  }

  const creating = listId === NEW_LIST || (lists !== null && lists.length === 0)

  return (
    <Modal open={open} onClose={onClose} title={title ?? t.addToList}>
      {lists === null ? (
        <p className="muted">{t.loading}</p>
      ) : (
        <>
          {lists.length > 0 && (
            <label>
              {t.chooseList}
              <ListPicker lists={lists} value={listId} onChange={(v) => { setListId(v); setMsg('') }} />
            </label>
          )}
          {creating ? (
            <NewListForm onCreated={(id) => load(id)} onCancel={lists.length ? () => setListId(lists[0].id) : undefined} />
          ) : (
            <>
              {children}
              <p className="muted small">{count} × {t.ingredients.toLowerCase()}</p>
              {msg && <p className="notice">{msg} {msg === t.addedToList && <Link to={`/lists/${listId}`}>→</Link>}</p>}
              <button className="primary" disabled={busy || !listId || count === 0} onClick={add}>{t.add}</button>
            </>
          )}
        </>
      )}
    </Modal>
  )
}
