import { supabase } from './supabase'
import type { Ingredient, ShoppingItem } from './types'

export interface ListOption {
  id: string
  name: string
  household_id: string
  household_name: string
}

/** Every shopping list the signed-in user can use (RLS limits it to their households). */
export async function myLists(): Promise<ListOption[]> {
  const { data } = await supabase.from('shopping_lists').select('id, name, household_id, households(name)').order('name')
  return (data ?? []).map((l: { id: string; name: string; household_id: string; households: { name: string } | { name: string }[] | null }) => ({
    id: l.id,
    name: l.name,
    household_id: l.household_id,
    household_name: (Array.isArray(l.households) ? l.households[0]?.name : l.households?.name) ?? '',
  }))
}

const key = (name: string, unit: string) => `${name.trim().toLowerCase()}|${unit.trim().toLowerCase()}`

/** Add items to a list, merging with unticked items of the same name and unit
 *  (also when the same ingredient appears twice in one recipe, e.g. salt in two sections). */
export async function addItemsToList(listId: string, items: Ingredient[], recipeId: string | null = null) {
  const { data, error } = await supabase.from('shopping_items').select('*').eq('list_id', listId).eq('checked', false)
  if (error) throw error
  const existing = new Map((data as ShoppingItem[]).map((i) => [key(i.name, i.unit), i]))
  const updates = new Map<string, number>()
  const inserts = new Map<string, { list_id: string; name: string; amount: number | null; unit: string; recipe_id: string | null }>()
  const round = (n: number) => Math.round(n * 100) / 100

  for (const item of items) {
    if (!item.name?.trim()) continue
    const k = key(item.name, item.unit ?? '')
    const amount = item.amount === null || item.amount === undefined ? null : Number(item.amount)
    const pending = inserts.get(k)
    if (pending) {
      if (pending.amount !== null && amount !== null) pending.amount = round(pending.amount + amount)
      continue
    }
    const match = existing.get(k)
    if (match) {
      if (match.amount !== null && amount !== null) {
        const sum = round(Number(match.amount) + amount)
        match.amount = sum
        updates.set(match.id, sum)
      }
      continue
    }
    inserts.set(k, { list_id: listId, name: item.name.trim(), amount: amount === null ? null : round(amount), unit: (item.unit ?? '').trim(), recipe_id: recipeId })
  }

  for (const [id, amount] of updates) {
    const res = await supabase.from('shopping_items').update({ amount }).eq('id', id)
    if (res.error) throw res.error
  }
  if (inserts.size) {
    const res = await supabase.from('shopping_items').insert([...inserts.values()])
    if (res.error) throw res.error
  }
}

/** Readable text for any error, including Supabase errors (which are plain objects). */
export function errorText(e: unknown): string {
  if (e instanceof Error) return e.message
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message)
  return String(e)
}
