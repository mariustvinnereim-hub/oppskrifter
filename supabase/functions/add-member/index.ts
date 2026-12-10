// Supabase Edge Function "add-member".
// Lets a household owner add someone by email: an existing user is added straight away,
// a new person gets an invitation email and is added to the household at the same time.
// Keep "Verify JWT" on: only signed-in users can call it, and the code checks ownership.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

function secretKey(): string {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS')
  if (keys) {
    try {
      const parsed = JSON.parse(keys)
      return parsed.default ?? Object.values(parsed)[0]
    } catch { /* fall through */ }
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), { auth: { persistSession: false } })

    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: caller, error: authError } = await admin.auth.getUser(jwt)
    if (authError || !caller.user) return json({ error: 'Not signed in' }, 401)

    const { householdId, email, redirectTo } = await req.json()
    const address = String(email ?? '').trim().toLowerCase()
    if (!householdId || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) return json({ error: 'Invalid email address' }, 400)

    const { data: household } = await admin.from('households').select('id, owner_id').eq('id', householdId).maybeSingle()
    if (!household || household.owner_id !== caller.user.id) return json({ error: 'Only the household owner can add members' }, 403)

    // Find an existing user with this email.
    let userId: string | null = null
    for (let page = 1; page <= 20 && !userId; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 })
      if (error) throw error
      userId = data.users.find((u) => u.email?.toLowerCase() === address)?.id ?? null
      if (data.users.length < 200) break
    }

    let status: 'added' | 'invited' = 'added'
    if (!userId) {
      const { data, error } = await admin.auth.admin.inviteUserByEmail(address, redirectTo ? { redirectTo } : undefined)
      if (error) throw error
      userId = data.user.id
      status = 'invited'
      // The sign-up trigger normally creates the profile; make sure it exists before adding.
      await admin.from('profiles').upsert({ id: userId, display_name: address.split('@')[0] }, { onConflict: 'id', ignoreDuplicates: true })
    }

    const { error: insertError } = await admin
      .from('household_members')
      .upsert({ household_id: householdId, user_id: userId }, { onConflict: 'household_id,user_id', ignoreDuplicates: true })
    if (insertError) throw insertError

    return json({ status, userId })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 400)
  }
})
