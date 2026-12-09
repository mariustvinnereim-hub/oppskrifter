// In-memory stand-in for @supabase/supabase-js, used only by `npm run demo`
// to preview the UI without a real backend. Data lives in localStorage.
/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>
const KEY = 'demo-db'
const seedUser = { id: 'u1', email: 'demo@example.com' }
function load(): Record<string, Row[]> {
  const s = localStorage.getItem(KEY)
  if (s) return JSON.parse(s)
  return {
    profiles: [
      { id: 'u1', display_name: 'Marius', default_servings: 4 },
      { id: 'u2', display_name: 'Partner', default_servings: 6 },
    ],
    recipes: [
      { id: 'r1', owner_id: 'u1', name: 'Pannekaker', servings: 6, tags: ['frokost', 'søtt'], image_path: null, updated_at: '', created_at: '',
        ingredients: [{ amount: 3, unit: 'stk', name: 'egg' }, { amount: 6, unit: 'dl', name: 'melk' }, { amount: 3, unit: 'dl', name: 'hvetemel' }, { amount: null, unit: '', name: 'smør til steking' }],
        steps: ['Visp mel og halvparten av melken til en klumpfri røre.', 'Tilsett resten av melken og eggene.', 'La røren svelle i 20 minutter.', 'Stek tynne pannekaker i smør.'] },
      { id: 'r2', owner_id: 'u2', name: 'Kyllinggryte', servings: 4, tags: ['middag', 'kylling'], image_path: null, updated_at: '', created_at: '',
        ingredients: [{ amount: 500, unit: 'g', name: 'kyllingfilet' }, { amount: 1, unit: 'boks', name: 'hakkede tomater' }],
        steps: ['Brun kyllingen.', 'Tilsett tomater og la det småkoke i 20 minutter.'] },
    ],
  }
}
let db = load()
const persist = () => localStorage.setItem(KEY, JSON.stringify(db))
let session: any = localStorage.getItem('demo-session') ? { user: seedUser } : null
const listeners: ((e: string, s: any) => void)[] = []
const emit = () => listeners.forEach((l) => l('change', session))

class Query implements PromiseLike<any> {
  private filters: [string, any][] = []
  private op: 'select' | 'insert' | 'update' | 'delete' = 'select'
  private payload: Row | null = null
  private single = false
  private orderBy: string | null = null
  constructor(private table: string) {}
  select() { return this }
  insert(row: Row) { this.op = 'insert'; this.payload = row; return this }
  update(row: Row) { this.op = 'update'; this.payload = row; return this }
  delete() { this.op = 'delete'; return this }
  eq(col: string, v: any) { this.filters.push([col, v]); return this }
  order(col: string) { this.orderBy = col; return this }
  maybeSingle() { this.single = true; return this }
  private run() {
    const rows = (db[this.table] ??= [])
    const match = (r: Row) => this.filters.every(([c, v]) => r[c] === v)
    if (this.op === 'insert') { rows.push({ owner_id: seedUser.id, ...this.payload }); persist(); return { data: null, error: null } }
    if (this.op === 'update') { rows.forEach((r) => match(r) && Object.assign(r, this.payload)); persist(); return { data: null, error: null } }
    if (this.op === 'delete') { db[this.table] = rows.filter((r) => !match(r)); persist(); return { data: null, error: null } }
    let out = rows.filter(match).map((r) => ({ ...r }))
    if (this.orderBy) out.sort((a, b) => String(a[this.orderBy!]).localeCompare(String(b[this.orderBy!])))
    return { data: this.single ? out[0] ?? null : out, error: null }
  }
  then<A, B>(ok?: (v: any) => A, bad?: (e: any) => B) { return Promise.resolve(this.run()).then(ok, bad) }
}

export function createClient() {
  return {
    from: (t: string) => new Query(t),
    auth: {
      getSession: async () => ({ data: { session } }),
      onAuthStateChange: (cb: any) => { listeners.push(cb); return { data: { subscription: { unsubscribe() {} } } } },
      signInWithPassword: async () => { session = { user: seedUser }; localStorage.setItem('demo-session', '1'); emit(); return { error: null } },
      signInWithOtp: async () => ({ error: null }),
      signOut: async () => { session = null; localStorage.removeItem('demo-session'); emit(); return { error: null } },
      updateUser: async () => ({ error: null }),
    },
    storage: {
      from: () => ({
        upload: async (path: string, blob: Blob) => {
          const url = await new Promise<string>((r) => { const f = new FileReader(); f.onload = () => r(String(f.result)); f.readAsDataURL(blob) })
          localStorage.setItem('img:' + path, url)
          return { error: null }
        },
        remove: async (paths: string[]) => { paths.forEach((p) => localStorage.removeItem('img:' + p)); return { error: null } },
        getPublicUrl: (path: string) => ({ data: { publicUrl: localStorage.getItem('img:' + path) ?? '' } }),
      }),
    },
  }
}
export type Session = any
