export interface Ingredient {
  amount: number | null
  unit: string
  name: string
}

export interface Profile {
  id: string
  display_name: string
  default_servings: number
}

export interface Recipe {
  id: string
  owner_id: string
  name: string
  servings: number
  tags: string[]
  ingredients: Ingredient[]
  steps: string[]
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
