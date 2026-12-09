import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../supabase'
import { useAuth } from '../auth'
import { useI18n, type Lang } from '../i18n'
import ServingsStepper from '../components/ServingsStepper'

export default function ProfilePage() {
  const { t, lang, setLang } = useI18n()
  const { session, profile, refreshProfile } = useAuth()
  const [name, setName] = useState('')
  const [servings, setServings] = useState(6)
  const [msg, setMsg] = useState('')
  const [password, setPassword] = useState('')
  const [pwMsg, setPwMsg] = useState('')

  useEffect(() => {
    if (profile) {
      setName(profile.display_name)
      setServings(profile.default_servings)
    }
  }, [profile])

  async function save(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.from('profiles').update({ display_name: name.trim(), default_servings: servings }).eq('id', session!.user.id)
    setMsg(error ? error.message : t.saved)
    if (!error) await refreshProfile()
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.auth.updateUser({ password })
    setPwMsg(error ? error.message : t.passwordChanged)
    if (!error) setPassword('')
  }

  return (
    <main className="page narrow stack">
      <h1>{t.profile}</h1>
      <p className="muted">{session?.user.email}</p>

      <form onSubmit={save} className="stack">
        <label>
          {t.displayName}
          <input required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="field">
          <label htmlFor="default-servings" className="label">{t.defaultServings}</label>
          <ServingsStepper id="default-servings" value={servings} onChange={setServings} />
          <p className="muted small">{t.defaultServingsHelp}</p>
        </div>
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

      <form onSubmit={changePassword} className="stack">
        <label>
          {t.newPassword}
          <input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {pwMsg && <p className="notice">{pwMsg}</p>}
        <button>{t.changePassword}</button>
      </form>
    </main>
  )
}
