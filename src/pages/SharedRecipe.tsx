import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { imageUrl, supabase } from '../supabase'
import { useI18n } from '../i18n'
import { Description, IngredientList, StepList } from '../components/RecipeBody'
import ServingsStepper from '../components/ServingsStepper'
import { RecipeTimes } from './RecipeView'
import type { Recipe } from '../types'

type Shared = Pick<Recipe, 'name' | 'servings' | 'tags' | 'ingredients' | 'steps' | 'image_path' | 'prep_minutes' | 'cook_minutes' | 'description'> & { owner_name: string }

export default function SharedRecipe() {
  const { token } = useParams()
  const { t } = useI18n()
  const [recipe, setRecipe] = useState<Shared | null | undefined>(undefined)
  const [servings, setServings] = useState<number | null>(null)

  useEffect(() => {
    supabase.rpc('get_shared_recipe', { token }).then(({ data }) => setRecipe((data as Shared) ?? null))
  }, [token])

  if (recipe === undefined) return <main className="page narrow"><p className="muted">{t.loading}</p></main>
  if (recipe === null) return <main className="page narrow"><p>{t.notFound}</p></main>
  const shown = servings ?? recipe.servings
  const img = imageUrl(recipe.image_path)

  return (
    <main className="page narrow recipe">
      {img && <img className="hero" src={img} alt={recipe.name} />}
      <h1>{recipe.name}</h1>
      <p className="muted small meta">
        <span>{t.sharedBy} {recipe.owner_name}</span>
        {recipe.tags.length > 0 && <span className="tags">{recipe.tags.join(' · ')}</span>}
      </p>
      <RecipeTimes prep={recipe.prep_minutes} cook={recipe.cook_minutes} />
      <div className="toolbar no-print"><button onClick={() => window.print()}>🖨 {t.print}</button></div>
      <section className="servings row gap">
        <label htmlFor="servings">{t.servings}</label>
        <ServingsStepper id="servings" value={shown} onChange={setServings} />
      </section>
      <Description text={recipe.description} />
      <section>
        <h2>{t.ingredients}</h2>
        <IngredientList items={recipe.ingredients} from={recipe.servings} to={shown} />
      </section>
      <section>
        <h2>{t.procedure}</h2>
        <StepList steps={recipe.steps} />
      </section>
      <p className="muted small">{t.appName}</p>
    </main>
  )
}
