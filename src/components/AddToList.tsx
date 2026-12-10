import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth'
import { useI18n } from '../i18n'
import { addItemsToList, errorText, myLists, type ListOption } from '../lists'
import type { Ingredient } from '../types'
import Modal from './Modal'
import ListPicker, { NEW_LIST } from './ListPicker'
import NewListForm from './NewListForm'

export default function AddToList({ open, onClose, items, recipeId }: { open: boolean; onClose: () => void; items: Ingredient[]; recipeId: string }) {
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
      await addItemsToList(listId, items, recipeId)
      localStorage.setItem('lastList', listId)
      setMsg(t.addedToList)
    } catch (e) {
      setMsg(errorText(e))
    }
    setBusy(false)
  }

  const creating = listId === NEW_LIST || (lists !== null && lists.length === 0)

  return (
    <Modal open={open} onClose={onClose} title={t.addToList}>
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
              <p className="muted small">{items.filter((i) => i.name.trim()).length} × {t.ingredients.toLowerCase()}</p>
              {msg && <p className="notice">{msg} {msg === t.addedToList && <Link to={`/lists/${listId}`}>→</Link>}</p>}
              <button className="primary" disabled={busy || !listId} onClick={add}>{t.add}</button>
            </>
          )}
        </>
      )}
    </Modal>
  )
}
