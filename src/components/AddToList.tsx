import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '../i18n'
import { addItemsToList, myLists, type ListOption } from '../lists'
import type { Ingredient } from '../types'
import Modal from './Modal'

export default function AddToList({ open, onClose, items, recipeId }: { open: boolean; onClose: () => void; items: Ingredient[]; recipeId: string }) {
  const { t } = useI18n()
  const [lists, setLists] = useState<ListOption[] | null>(null)
  const [listId, setListId] = useState(() => localStorage.getItem('lastList') ?? '')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!open) return
    setMsg('')
    myLists().then((l) => {
      setLists(l)
      if (!l.some((x) => x.id === listId)) setListId(l[0]?.id ?? '')
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  async function add() {
    setBusy(true)
    try {
      await addItemsToList(listId, items, recipeId)
      localStorage.setItem('lastList', listId)
      setMsg(t.addedToList)
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e))
    }
    setBusy(false)
  }

  return (
    <Modal open={open} onClose={onClose} title={t.addToList}>
      {lists === null ? (
        <p className="muted">{t.loading}</p>
      ) : lists.length === 0 ? (
        <p>{t.noListsToAdd} <Link to="/lists">{t.goToLists} →</Link></p>
      ) : (
        <>
          <label>
            {t.chooseList}
            <select value={listId} onChange={(e) => setListId(e.target.value)}>
              {lists.map((l) => <option key={l.id} value={l.id}>{l.household_name} · {l.name}</option>)}
            </select>
          </label>
          <p className="muted small">{items.filter((i) => i.name.trim()).length} × {t.ingredients.toLowerCase()}</p>
          {msg && <p className="notice">{msg} {msg === t.addedToList && <Link to={`/lists/${listId}`}>→</Link>}</p>}
          <button className="primary" disabled={busy || !listId} onClick={add}>{t.add}</button>
        </>
      )}
    </Modal>
  )
}
