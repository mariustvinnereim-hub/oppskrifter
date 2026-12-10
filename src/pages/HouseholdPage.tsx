import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'
import { useI18n } from '../i18n'
import type { Household, Profile } from '../types'

export default function HouseholdPage() {
  const { id } = useParams()
  const { t } = useI18n()
  const { session } = useAuth()
  const me = session!.user.id
  const navigate = useNavigate()
  const [household, setHousehold] = useState<Household | null | undefined>(undefined)
  const [memberIds, setMemberIds] = useState<string[]>([])
  const [users, setUsers] = useState<Profile[]>([])
  const [pick, setPick] = useState('')
  const [error, setError] = useState('')
  const [email, setEmail] = useState('')
  const [adding, setAdding] = useState(false)
  const [addMsg, setAddMsg] = useState('')

  async function load() {
    const [h, m, u] = await Promise.all([
      supabase.from('households').select('*').eq('id', id!).maybeSingle(),
      supabase.from('household_members').select('user_id').eq('household_id', id!),
      supabase.from('profiles').select('id, display_name').order('display_name'),
    ])
    setHousehold(h.data as Household | null)
    setMemberIds((m.data ?? []).map((x: { user_id: string }) => x.user_id))
    setUsers((u.data as Profile[]) ?? [])
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  async function run(p: PromiseLike<{ error: { message: string } | null }>) {
    const res = await p
    if (res.error) setError(res.error.message)
    else load()
    return !res.error
  }

  async function addByEmail(e: FormEvent) {
    e.preventDefault()
    setAdding(true)
    setAddMsg('')
    const { data, error } = await supabase.functions.invoke('add-member', {
      body: { householdId: id, email: email.trim(), redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}` },
    })
    setAdding(false)
    if (error || data?.error) {
      let detail = data?.error ?? error?.message ?? ''
      try {
        const ctx = (error as { context?: Response })?.context
        if (ctx?.status === 404) detail = t.addMemberNotSetUp
        else if (ctx) detail = (await ctx.json()).error ?? detail
      } catch { /* keep detail */ }
      return setAddMsg(detail || t.addMemberNotSetUp)
    }
    setAddMsg(data.status === 'invited' ? t.memberInvited : t.memberAdded)
    setEmail('')
    load()
  }

  if (household === undefined) return <main className="page narrow"><p className="muted">{t.loading}</p></main>
  if (household === null) return <main className="page narrow"><p>{t.notFound}</p><Link to="/profile">← {t.profile}</Link></main>

  const isOwner = household.owner_id === me
  const nameOf = (uid: string) => users.find((u) => u.id === uid)?.display_name ?? '?'
  const candidates = users.filter((u) => !memberIds.includes(u.id))

  return (
    <main className="page narrow stack">
      <Link to="/profile#households" className="muted">← {t.profile}</Link>
      <div>
        <h1>{household.name}</h1>
        <p className="muted small">{t.household} · {t.owner}: {nameOf(household.owner_id)}</p>
      </div>
      {error && <p className="error">{error}</p>}

      <section className="panel stack">
        <h2>{t.members}</h2>
        <ul className="members">
          {memberIds.map((uid) => (
            <li key={uid} className="row between gap wrap">
              <span>{nameOf(uid)}{uid === household.owner_id && <span className="badge">{t.owner}</span>}</span>
              <span className="row gap">
                {isOwner && uid !== me && (
                  <>
                    <button className="small-btn" onClick={() => confirm(`${t.makeOwner}: ${nameOf(uid)}?`) && run(supabase.from('households').update({ owner_id: uid }).eq('id', household.id))}>{t.makeOwner}</button>
                    <button className="small-btn danger" onClick={() => confirm(t.confirmRemoveMember) && run(supabase.from('household_members').delete().eq('household_id', household.id).eq('user_id', uid))}>{t.remove}</button>
                  </>
                )}
                {!isOwner && uid === me && (
                  <button className="small-btn danger" onClick={async () => confirm(t.confirmLeave) && (await run(supabase.from('household_members').delete().eq('household_id', household.id).eq('user_id', me))) && navigate('/profile')}>{t.leave}</button>
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {isOwner && (
        <section className="panel stack">
          <h2>{t.addMember}</h2>
          {candidates.length > 0 && (
            <div className="row gap">
              <select value={pick} onChange={(e) => setPick(e.target.value)} aria-label={t.chooseUser}>
                <option value="">{t.chooseUser}</option>
                {candidates.map((u) => <option key={u.id} value={u.id}>{u.display_name}</option>)}
              </select>
              <button disabled={!pick} onClick={() => run(supabase.from('household_members').insert({ household_id: household.id, user_id: pick })).then(() => setPick(''))}>{t.add}</button>
            </div>
          )}
          <form className="stack" onSubmit={addByEmail}>
            <label>
              {t.addByEmail}
              <div className="row gap">
                <input type="email" required placeholder={t.email} value={email} onChange={(e) => setEmail(e.target.value)} />
                <button disabled={adding}>{adding ? t.saving : t.add}</button>
              </div>
            </label>
            <p className="muted small">{t.addByEmailHelp}</p>
            {addMsg && <p className="notice">{addMsg}</p>}
          </form>
        </section>
      )}

      {isOwner && (
        <section className="panel stack">
          <button onClick={async () => {
            const name = prompt(t.householdName, household.name)?.trim()
            if (name) run(supabase.from('households').update({ name }).eq('id', household.id))
          }}>{t.rename}</button>
          <button className="danger" onClick={async () => confirm(t.confirmDeleteHousehold) && (await run(supabase.from('households').delete().eq('id', household.id))) && navigate('/profile')}>{t.delete}</button>
        </section>
      )}
    </main>
  )
}
