import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'
import { useI18n } from '../i18n'
import { errorText } from '../lists'
import type { Household } from '../types'

/** Create a shopping list in one of the user's households. */
export default function NewListForm({ onCreated, onCancel }: { onCreated: (id: string) => void; onCancel?: () => void }) {
  const { t } = useI18n()
  const { session } = useAuth()
  const [households, setHouseholds] = useState<Household[] | null>(null)
  const [householdId, setHouseholdId] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.from('households').select('*').order('name').then(({ data }) => {
      const h = (data as Household[]) ?? []
      setHouseholds(h)
      setHouseholdId(h[0]?.id ?? '')
    })
  }, [])

  async function create(e: FormEvent) {
    e.preventDefault()
    const id = crypto.randomUUID()
    const res = await supabase.from('shopping_lists').insert({ id, name: name.trim(), household_id: householdId, owner_id: session!.user.id })
    if (res.error) return setError(errorText(res.error))
    setName('')
    onCreated(id)
  }

  if (households === null) return <p className="muted">{t.loading}</p>
  if (households.length === 0) return <p className="muted">{t.needHousehold} <Link to="/profile#households">{t.profile} →</Link></p>

  return (
    <form className="stack new-list" onSubmit={create}>
      <input required autoFocus placeholder={t.listName} aria-label={t.listName} value={name} onChange={(e) => setName(e.target.value)} />
      {households.length > 1 && (
        <select value={householdId} aria-label={t.household} onChange={(e) => setHouseholdId(e.target.value)}>
          {households.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
        </select>
      )}
      {error && <p className="error">{error}</p>}
      <div className="row gap">
        <button className="primary">{t.create}</button>
        {onCancel && <button type="button" onClick={onCancel}>{t.cancel}</button>}
      </div>
    </form>
  )
}
