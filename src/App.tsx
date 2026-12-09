import { useEffect } from 'react'
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { useAuth } from './auth'
import { useI18n } from './i18n'
import { isConfigured, supabase } from './supabase'
import Login from './pages/Login'
import RecipeList from './pages/RecipeList'
import RecipeView from './pages/RecipeView'
import RecipeEdit from './pages/RecipeEdit'
import ProfilePage from './pages/Profile'

// Invite, recovery and email-link sign-ins should land on Profile so the user can set a password.
const cameFromEmailLink = /type=(invite|recovery|magiclink)/.test(window.location.hash)

export default function App() {
  const { session, loading } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()

  useEffect(() => {
    if (session && cameFromEmailLink) navigate('/profile', { replace: true })
  }, [session, navigate])

  if (!isConfigured) return <main className="page narrow"><p className="notice">{t.notConfigured}</p></main>
  if (loading) return <main className="page narrow"><p className="muted">{t.loading}</p></main>
  if (!session) return <Login />

  return (
    <>
      <header className="topbar">
        <NavLink to="/" className="brand">{t.appName}</NavLink>
        <nav>
          <NavLink to="/" end>{t.recipes}</NavLink>
          <NavLink to="/profile">{t.profile}</NavLink>
          <button className="link" onClick={() => supabase.auth.signOut()}>{t.signOut}</button>
        </nav>
      </header>
      <Routes>
        <Route path="/" element={<RecipeList />} />
        <Route path="/recipes/new" element={<RecipeEdit />} />
        <Route path="/recipes/:id" element={<RecipeView />} />
        <Route path="/recipes/:id/edit" element={<RecipeEdit />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
