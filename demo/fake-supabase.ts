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
      { id: 'u1', display_name: 'Marius', default_servings: 4, default_list_id: null },
      { id: 'u2', display_name: 'Partner', default_servings: 6 },
    ],
    recipes: [
      { id: 'r1', owner_id: 'u1', name: 'Pannekaker', servings: 6, tags: ['frokost', 'søtt'], image_path: null, updated_at: '', created_at: '',
        ingredients: [{ amount: 3, unit: 'stk', name: 'egg' }, { amount: 6, unit: 'dl', name: 'melk' }, { amount: 3, unit: 'dl', name: 'hvetemel' }, { amount: null, unit: '', name: 'smør til steking' }],
        steps: ['Visp mel og halvparten av melken til en klumpfri røre.', 'Tilsett resten av melken og eggene.', 'La røren svelle i 20 minutter.', 'Stek tynne pannekaker i smør.'] },
      { id: 'r3', owner_id: 'u1', name: 'Chili con carne', servings: 4, tags: ['middag'], image_path: null, updated_at: '', created_at: '', prep_minutes: 20, cook_minutes: 60,
        description: 'Best dagen etter! Server med ris, rømme og nachos.',
        ingredients: [{ heading: 'Krydderblanding' }, { amount: 2, unit: 'ts', name: 'spisskummen' }, { amount: 1, unit: 'ts', name: 'chilipulver' }, { heading: 'Chili con carne' }, { amount: 500, unit: 'g', name: 'kjøttdeig' }, { amount: 1, unit: 'boks', name: 'kidneybønner' }],
        steps: [{ heading: 'Krydderblanding' }, 'Rist krydderne i en tørr panne.', 'Knus i morter.', { heading: 'Chili con carne' }, 'Brun kjøttdeigen.', 'Tilsett krydder og bønner og la småkoke.'] },
      { id: 'r2', owner_id: 'u2', name: 'Kyllinggryte', servings: 4, tags: ['middag', 'kylling'], image_path: null, updated_at: '', created_at: '',
        ingredients: [{ amount: 500, unit: 'g', name: 'kyllingfilet' }, { amount: 1, unit: 'boks', name: 'hakkede tomater' }],
        steps: ['Brun kyllingen.', 'Tilsett tomater og la det småkoke i 20 minutter.'] },
    ],
    households: [{ id: 'h1', name: 'Hjemme', owner_id: 'u1' }],
    household_members: [{ household_id: 'h1', user_id: 'u1' }, { household_id: 'h1', user_id: 'u2' }],
    shopping_lists: [{ id: 'l1', household_id: 'h1', name: 'Ukeshandel', owner_id: 'u1', created_at: '1' }],
    shopping_items: [
      { id: 'i1', list_id: 'l1', name: 'brød', amount: null, unit: '', checked: false, recipe_id: null, created_at: '1' },
      { id: 'i2', list_id: 'l1', name: 'melk', amount: 2, unit: 'l', checked: true, recipe_id: null, created_at: '2' },
    ],
    recipe_marks: [{ user_id: 'u1', recipe_id: 'r1', favorite: true, rating: 4 }],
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
  private cols = ''
  private ins: [string, any[]][] = []
  private ranges: [string, '>=' | '<=', any][] = []
  constructor(private table: string) {}
  select(cols = '*') { this.cols = cols; return this }
  gte(col: string, v: any) { this.ranges.push([col, '>=', v]); return this }
  lte(col: string, v: any) { this.ranges.push([col, '<=', v]); return this }
  in(col: string, v: any[]) { this.ins.push([col, v]); return this }
  upsert(row: Row) { this.op = 'upsert' as any; this.payload = row; return this }
  insert(row: Row) { this.op = 'insert'; this.payload = row; return this }
  update(row: Row) { this.op = 'update'; this.payload = row; return this }
  delete() { this.op = 'delete'; return this }
  eq(col: string, v: any) { this.filters.push([col, v]); return this }
  order(col: string) { this.orderBy = col; return this }
  maybeSingle() { this.single = true; return this }
  private run() {
    const rows = (db[this.table] ??= [])
    const match = (r: Row) => this.filters.every(([c, v]) => r[c] === v) && this.ins.every(([c, v]) => v.includes(r[c])) && this.ranges.every(([c, op, v]) => (op === '>=' ? r[c] >= v : r[c] <= v))
    if ((this.op as string) === 'upsert') {
      const p = this.payload!
      const ex = rows.find((r) => r.user_id === p.user_id && r.recipe_id === p.recipe_id)
      if (ex) Object.assign(ex, p); else rows.push({ ...p })
      persist(); return { data: null, error: null }
    }
    if (this.op === 'insert') {
      const list = Array.isArray(this.payload) ? this.payload : [this.payload]
      for (const p of list) {
        const row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), owner_id: seedUser.id, checked: false, ...p }
        rows.push(row)
        if (this.table === 'households') (db.household_members ??= []).push({ household_id: row.id, user_id: row.owner_id })
      }
      persist(); bump(); return { data: null, error: null }
    }
    if (this.op === 'update') { rows.forEach((r) => match(r) && Object.assign(r, this.payload)); persist(); bump(); return { data: null, error: null } }
    if (this.op === 'delete') { db[this.table] = rows.filter((r) => !match(r)); persist(); bump(); return { data: null, error: null } }
    let out = rows.filter(match).map((r) => ({ ...r }))
    if (this.cols.includes('households(')) out = out.map((r) => ({ ...r, households: db.households.find((h) => h.id === r.household_id) }))
    if (this.cols.includes('profiles(')) out = out.map((r) => ({ ...r, profiles: db.profiles.find((h) => h.id === r.user_id) }))
    if (this.orderBy) out.sort((a, b) => String(a[this.orderBy!]).localeCompare(String(b[this.orderBy!])))
    return { data: this.single ? out[0] ?? null : out, error: null }
  }
  then<A, B>(ok?: (v: any) => A, bad?: (e: any) => B) { return Promise.resolve(this.run()).then(ok, bad) }
}

const subs: (() => void)[] = []
const bump = () => setTimeout(() => subs.forEach((f) => f()), 50)

export function createClient() {
  return {
    rpc: async () => ({ data: db.recipes.find((r) => r.share_token) ? { ...db.recipes.find((r) => r.share_token), owner_name: 'Marius' } : null, error: null }),
    channel: () => {
      const ch: any = { on: (_a: any, _b: any, cb: () => void) => { subs.push(cb); return ch }, subscribe: (cb: (s: string) => void) => { cb('SUBSCRIBED'); return ch } }
      return ch
    },
    removeChannel: () => {},
    functions: { invoke: async () => ({ data: { name: 'Importert lapskaus', servings: 4, prep_minutes: 20, cook_minutes: 90, ingredients: ['500 g lammekjøtt', '1 ½ ss smør', '2-3 gulrøtter', 'salt og pepper'], steps: ['Skjær kjøttet i terninger.', 'Kok alt i 1,5 time.'], tags: ['middag', 'Gryte'], image: null, source_url: 'https://www.matprat.no/oppskrifter/x/' }, error: null }) },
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
        copy: async () => ({ error: null }),
        remove: async (paths: string[]) => { paths.forEach((p) => localStorage.removeItem('img:' + p)); return { error: null } },
        getPublicUrl: (path: string) => ({ data: { publicUrl: localStorage.getItem('img:' + path) ?? '' } }),
      }),
    },
  }
}
export type Session = any
