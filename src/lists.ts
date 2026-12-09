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

/** Add items to a list, merging with unticked items of the same name and unit. */
export async function addItemsToList(listId: string, items: Ingredient[], recipeId: string | null = null) {
  const { data, error } = await supabase.from('shopping_items').select('*').eq('list_id', listId).eq('checked', false)
  if (error) throw error
  const existing = new Map((data as ShoppingItem[]).map((i) => [key(i.name, i.unit), i]))
  const inserts: Record<string, unknown>[] = []
  for (const item of items) {
    if (!item.name.trim()) continue
    const match = existing.get(key(item.name, item.unit))
    if (match) {
      if (match.amount !== null && item.amount !== null) {
        const amount = Math.round((Number(match.amount) + item.amount) * 100) / 100
        const res = await supabase.from('shopping_items').update({ amount }).eq('id', match.id)
        if (res.error) throw res.error
        match.amount = amount
      }
      continue
    }
    const row = { list_id: listId, name: item.name.trim(), amount: item.amount === null ? null : Math.round(item.amount * 100) / 100, unit: item.unit.trim(), recipe_id: recipeId }
    inserts.push(row)
    existing.set(key(item.name, item.unit), { ...row, id: '', checked: false, created_at: '' } as ShoppingItem)
  }
  if (inserts.length) {
    const res = await supabase.from('shopping_items').insert(inserts)
    if (res.error) throw res.error
  }
}
