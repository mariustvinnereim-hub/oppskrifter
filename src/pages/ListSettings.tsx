import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'
import { useI18n } from '../i18n'
import { errorText } from '../lists'
import type { Household, Profile, ShoppingList } from '../types'

export default function ListSettings() {
  const { id } = useParams()
  const { t } = useI18n()
  const { session } = useAuth()
  const me = session!.user.id
  const navigate = useNavigate()
  const [list, setList] = useState<ShoppingList | null | undefined>(undefined)
  const [household, setHousehold] = useState<Household | null>(null)
  const [members, setMembers] = useState<Profile[]>([])
  const [name, setName] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    supabase.from('shopping_lists').select('*').eq('id', id!).maybeSingle().then(async ({ data }) => {
      setList(data as ShoppingList | null)
      if (!data) return
      setName(data.name)
      const [h, m] = await Promise.all([
        supabase.from('households').select('*').eq('id', data.household_id).maybeSingle(),
        supabase.from('household_members').select('profiles(id, display_name)').eq('household_id', data.household_id),
      ])
      setHousehold(h.data as Household | null)
      setMembers(((m.data ?? []) as unknown as { profiles: Profile }[]).map((x) => x.profiles).filter(Boolean))
    })
  }, [id])

  if (list === undefined) return <main className="page narrow"><p className="muted">{t.loading}</p></main>
  if (list === null) return <main className="page narrow"><p>{t.notFound}</p><Link to="/profile">← {t.profile}</Link></main>

  const canManage = list.owner_id === me || household?.owner_id === me
  const ownerName = members.find((m) => m.id === list.owner_id)?.display_name ?? '?'

  async function update(patch: Partial<ShoppingList>) {
    const res = await supabase.from('shopping_lists').update(patch).eq('id', list!.id)
    if (res.error) return setMsg(errorText(res.error))
    setList({ ...list!, ...patch })
    setMsg(t.saved)
  }

  async function remove() {
    if (!confirm(t.confirmDeleteList)) return
    const res = await supabase.from('shopping_lists').delete().eq('id', list!.id)
    if (res.error) return setMsg(errorText(res.error))
    navigate('/profile')
  }

  return (
    <main className="page narrow stack">
      <Link to="/profile" className="muted">← {t.profile}</Link>
      <div>
        <h1>{list.name}</h1>
        <p className="muted small">{household?.name} · {t.owner}: {ownerName} · <Link to={`/lists/${list.id}`}>{t.lists} →</Link></p>
      </div>
      {msg && <p className="notice">{msg}</p>}
      {canManage ? (
        <section className="panel stack">
          <form className="row gap" onSubmit={(e) => { e.preventDefault(); if (name.trim()) update({ name: name.trim() }) }}>
            <input aria-label={t.listName} value={name} onChange={(e) => setName(e.target.value)} />
            <button>{t.rename}</button>
          </form>
          <label>
            {t.transferTo}
            <select value={list.owner_id} onChange={(e) => confirm(`${t.transferTo}: ${members.find((m) => m.id === e.target.value)?.display_name}?`) && update({ owner_id: e.target.value })}>
              {members.map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}
            </select>
          </label>
          <button className="danger" onClick={remove}>{t.delete}</button>
        </section>
      ) : (
        <p className="muted">{t.owner}: {ownerName}</p>
      )}
    </main>
  )
}
