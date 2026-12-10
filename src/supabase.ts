import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isConfigured = Boolean(url && key)

// "Remember me on this device": when on, the session lives in localStorage and survives
// closing the browser; when off, it lives in sessionStorage and ends with the browser session.
const REMEMBER_KEY = 'rememberMe'
export const getRememberMe = () => localStorage.getItem(REMEMBER_KEY) !== '0'
export const setRememberMe = (on: boolean) => localStorage.setItem(REMEMBER_KEY, on ? '1' : '0')

const authStorage = {
  getItem: (k: string) => (getRememberMe() ? localStorage : sessionStorage).getItem(k) ?? sessionStorage.getItem(k) ?? localStorage.getItem(k),
  setItem: (k: string, v: string) => {
    const [use, other] = getRememberMe() ? [localStorage, sessionStorage] : [sessionStorage, localStorage]
    use.setItem(k, v)
    other.removeItem(k)
  },
  removeItem: (k: string) => {
    localStorage.removeItem(k)
    sessionStorage.removeItem(k)
  },
}

export const supabase = createClient(url ?? 'http://localhost', key ?? 'missing-key', {
  auth: { storage: authStorage, persistSession: true, autoRefreshToken: true },
})

export const IMAGE_BUCKET = 'recipe-images'

export function imageUrl(path: string | null | undefined): string | null {
  if (!path) return null
  return supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path).data.publicUrl
}
