export interface Ingredient {
  amount: number | null
  unit: string
  name: string
}

/** A subheading inside the ingredient or step list, e.g. "Spice mix". */
export interface Heading {
  heading: string
}

export type IngredientEntry = Ingredient | Heading
export type StepEntry = string | Heading

export function isHeading(x: unknown): x is Heading {
  return typeof x === 'object' && x !== null && 'heading' in x
}

export interface Profile {
  id: string
  display_name: string
  default_list_id?: string | null
}

export interface Recipe {
  id: string
  owner_id: string
  name: string
  servings: number
  tags: string[]
  description: string | null
  ingredients: IngredientEntry[]
  steps: StepEntry[]
  image_path: string | null
  prep_minutes: number | null
  cook_minutes: number | null
  source_url: string | null
  copied_from: string | null
  share_token: string | null
  created_at: string
  updated_at: string
}

export interface RecipeMark {
  user_id: string
  recipe_id: string
  favorite: boolean
  rating: number | null
}

export interface Household {
  id: string
  name: string
  owner_id: string
}

export interface ShoppingList {
  id: string
  household_id: string
  name: string
  owner_id: string
}

export interface ShoppingItem {
  id: string
  list_id: string
  name: string
  amount: number | null
  unit: string
  checked: boolean
  recipe_id: string | null
  created_at: string
}

/** One dinner in a household's week plan: cooked on start_date, lasting `days` days. */
export interface MealPlanEntry {
  id: string
  household_id: string
  recipe_id: string | null
  title: string
  start_date: string
  days: number
  servings_per_day: number
  /** Total servings for all its days; older rows only have servings_per_day. */
  servings: number | null
}
