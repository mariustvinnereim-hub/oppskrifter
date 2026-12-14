import { useEffect } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from './auth'
import { useI18n } from './i18n'
import { isConfigured } from './supabase'
import Login from './pages/Login'
import RecipeList from './pages/RecipeList'
import RecipeView from './pages/RecipeView'
import RecipeEdit from './pages/RecipeEdit'
import ProfilePage from './pages/Profile'
import CookMode from './pages/CookMode'
import SharedRecipe from './pages/SharedRecipe'
import Lists from './pages/Lists'
import ListView from './pages/ListView'
import HouseholdPage from './pages/HouseholdPage'
import ListSettings from './pages/ListSettings'
import WeekPlan from './pages/WeekPlan'
import Convert from './pages/Convert'

// Invite, recovery and email-link sign-ins should land on Profile so the user can set a password.
const cameFromEmailLink = /type=(invite|recovery|magiclink)/.test(window.location.hash)

export default function App() {
  const { session, loading } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    if (session && cameFromEmailLink) navigate('/profile', { replace: true })
  }, [session, navigate])

  // Shared read-only recipe links work without signing in.
  const shared = location.pathname.match(/^\/share\/([0-9a-f-]+)/i)
  if (shared && isConfigured) return <Routes><Route path="/share/:token" element={<SharedRecipe />} /></Routes>

  if (!isConfigured) return <main className="page narrow"><p className="notice">{t.notConfigured}</p></main>
  if (loading) return <main className="page narrow"><p className="muted">{t.loading}</p></main>
  if (!session) return <Login />

  return (
    <>
      <header className="topbar">
        <NavLink to="/" className="brand">{t.appName}</NavLink>
        <nav>
          <NavLink to="/" end>{t.recipes}</NavLink>
          <NavLink to="/plan">{t.plan}</NavLink>
          <NavLink to="/lists">{t.lists}</NavLink>
          <NavLink to="/convert">{t.convert}</NavLink>
          <NavLink to="/profile">{t.profile}</NavLink>
        </nav>
      </header>
      <Routes>
        <Route path="/" element={<RecipeList />} />
        <Route path="/recipes/new" element={<RecipeEdit />} />
        <Route path="/recipes/:id" element={<RecipeView />} />
        <Route path="/recipes/:id/edit" element={<RecipeEdit />} />
        <Route path="/recipes/:id/cook" element={<CookMode />} />
        <Route path="/plan" element={<WeekPlan />} />
        <Route path="/lists" element={<Lists />} />
        <Route path="/lists/:id" element={<ListView />} />
        <Route path="/lists/:id/settings" element={<ListSettings />} />
        <Route path="/households/:id" element={<HouseholdPage />} />
        <Route path="/convert" element={<Convert />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
