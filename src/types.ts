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
  created_at: string
  updated_at: string
}
