import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'
import { useI18n, type Lang } from '../i18n'
import { errorText, myLists, type ListOption } from '../lists'
import { applyTheme, getTheme, THEMES, type ThemeId } from '../theme'
import ListPicker, { NEW_LIST } from '../components/ListPicker'
import NewListForm from '../components/NewListForm'
import type { Household } from '../types'

export default function ProfilePage() {
  const { t, lang, setLang } = useI18n()
  const { session, profile, refreshProfile } = useAuth()
  const me = session!.user.id
  const [name, setName] = useState('')
  const [msg, setMsg] = useState('')
  const [password, setPassword] = useState('')
  const [pwMsg, setPwMsg] = useState('')
  const [theme, setTheme] = useState<ThemeId>(getTheme)
  const [lists, setLists] = useState<ListOption[]>([])
  const [households, setHouseholds] = useState<Household[]>([])
  const [creatingList, setCreatingList] = useState(false)
  const [listMsg, setListMsg] = useState('')
  const [newHousehold, setNewHousehold] = useState('')
  const [householdMsg, setHouseholdMsg] = useState('')

  async function loadLists() {
    const [l, h] = await Promise.all([myLists(), supabase.from('households').select('*').order('name')])
    setLists(l)
    setHouseholds((h.data as Household[]) ?? [])
  }

  useEffect(() => {
    loadLists()
  }, [])

  useEffect(() => {
    if (profile) setName(profile.display_name)
  }, [profile])

  useEffect(() => {
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
  }, [households])

  function pickTheme(id: ThemeId) {
    setTheme(id)
    applyTheme(id)
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.from('profiles').update({ display_name: name.trim() }).eq('id', me)
    setMsg(error ? errorText(error) : t.saved)
    if (!error) await refreshProfile()
  }

  async function setDefaultList(listId: string | null) {
    const { error } = await supabase.from('profiles').update({ default_list_id: listId }).eq('id', me)
    setListMsg(error ? errorText(error) : t.saved)
    if (!error) await refreshProfile()
  }

  async function createHousehold(e: FormEvent) {
    e.preventDefault()
    const res = await supabase.from('households').insert({ name: newHousehold.trim(), owner_id: me })
    if (res.error) return setHouseholdMsg(errorText(res.error))
    setNewHousehold('')
    setHouseholdMsg('')
    loadLists()
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.auth.updateUser({ password })
    setPwMsg(error ? errorText(error) : t.passwordChanged)
    if (!error) setPassword('')
  }

  const defaultList = profile?.default_list_id && lists.some((l) => l.id === profile.default_list_id) ? profile.default_list_id : ''

  return (
    <main className="page narrow stack profile">
      <h1>{t.profile}</h1>
      <p className="muted">{session?.user.email}</p>

      <form onSubmit={save} className="stack">
        <label>
          {t.displayName}
          <input required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          {t.language}
          <select value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
            <option value="no">Norsk</option>
            <option value="en">English</option>
          </select>
        </label>
        {msg && <p className="notice">{msg}</p>}
        <button className="primary">{t.save}</button>
      </form>

      <div className="field">
        <span className="label">{t.theme}</span>
        <div className="themes">
          {THEMES.map((th) => (
            <button key={th.id} type="button" className="theme-option" aria-pressed={theme === th.id} onClick={() => pickTheme(th.id)}>
              <span className="swatch">{th.colors.map((c) => <span key={c} style={{ background: c }} />)}</span>
              {t.themes[th.id]}
            </button>
          ))}
        </div>
        <p className="muted small">{t.themeHelp}</p>
      </div>

      <section id="lists" className="stack">
        <h2>{t.shoppingLists}</h2>
        <div className="field">
          <label htmlFor="default-list" className="label">{t.defaultList}</label>
          <ListPicker id="default-list" allowNone lists={lists} value={creatingList ? NEW_LIST : defaultList} onChange={(v) => (v === NEW_LIST ? setCreatingList(true) : (setCreatingList(false), setDefaultList(v || null)))} />
          <p className="muted small">{t.defaultListHelp}</p>
          {listMsg && <p className="notice">{listMsg}</p>}
        </div>
        {creatingList && <NewListForm onCreated={async (id) => { setCreatingList(false); await setDefaultList(id); loadLists() }} onCancel={() => setCreatingList(false)} />}
        {lists.length > 0 && (
          <ul className="list-links">
            {lists.map((l) => (
              <li key={l.id}>
                <Link to={`/lists/${l.id}/settings`}>
                  <span>🛒 {l.name} <span className="muted small">· {l.household_name}</span></span>
                  <span className="muted small">{t.settings} →</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {!creatingList && households.length > 0 && <button onClick={() => setCreatingList(true)}>+ {t.newList}</button>}
      </section>

      <section id="households" className="stack">
        <h2>{t.households}</h2>
        <p className="muted small">{t.householdHelp}</p>
        {households.length > 0 && (
          <ul className="list-links">
            {households.map((h) => (
              <li key={h.id}>
                <Link to={`/households/${h.id}`}>
                  <span>🏠 {h.name}{h.owner_id === me && <span className="badge">{t.owner}</span>}</span>
                  <span className="muted small">{t.manage} →</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <form className="row gap" onSubmit={createHousehold}>
          <input required placeholder={t.householdName} aria-label={t.householdName} value={newHousehold} onChange={(e) => setNewHousehold(e.target.value)} />
          <button>+ {t.newHousehold}</button>
        </form>
        {householdMsg && <p className="error">{householdMsg}</p>}
      </section>

      <section className="stack">
        <h2>{t.password}</h2>
        <form onSubmit={changePassword} className="stack">
          <label>
            {t.newPassword}
            <input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {pwMsg && <p className="notice">{pwMsg}</p>}
          <button>{t.changePassword}</button>
        </form>
      </section>

      <button className="danger" onClick={() => supabase.auth.signOut()}>{t.signOut}</button>
    </main>
  )
}
