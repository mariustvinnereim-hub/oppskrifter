import { useState, type FormEvent } from 'react'
import { getRememberMe, setRememberMe, supabase } from '../supabase'
import { useI18n } from '../i18n'

export default function Login() {
  const { t } = useI18n()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'password' | 'link'>('password')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const [remember, setRemember] = useState(getRememberMe)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setInfo('')
    setBusy(true)
    setRememberMe(remember)
    if (mode === 'password') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setError(error.message)
    } else {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false, emailRedirectTo: `${window.location.origin}${import.meta.env.BASE_URL}profile` },
      })
      if (error) setError(error.message)
      else setInfo(t.linkSent)
    }
    setBusy(false)
  }

  return (
    <main className="page narrow login">
      <h1>{t.appName}</h1>
      <form onSubmit={submit} className="stack">
        <label>
          {t.email}
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {mode === 'password' && (
          <label>
            {t.password}
            <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
        )}
        <label className="check">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          {t.rememberMe}
        </label>
        {error && <p className="error">{error}</p>}
        {info && <p className="notice">{info}</p>}
        <button className="primary" disabled={busy}>{mode === 'password' ? t.signIn : t.sendLink}</button>
        <button type="button" className="link" onClick={() => setMode(mode === 'password' ? 'link' : 'password')}>
          {mode === 'password' ? t.forgotPassword : t.backToSignIn}
        </button>
        <p className="muted small">{t.invitedOnly}</p>
      </form>
    </main>
  )
}
