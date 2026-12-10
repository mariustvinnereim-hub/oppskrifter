// Supabase Edge Function "import-recipe".
// Fetches a recipe web page and returns the schema.org Recipe data most recipe sites
// (matprat.no, tine.no, etc.) publish for search engines, plus the image as a data URL.
// Only signed-in users can call it (leave "Verify JWT" on).

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

// deno-lint-ignore no-explicit-any
type Any = any

function findRecipe(node: Any): Any | null {
  if (!node || typeof node !== 'object') return null
  if (Array.isArray(node)) {
    for (const n of node) {
      const r = findRecipe(n)
      if (r) return r
    }
    return null
  }
  const type = node['@type']
  if (type === 'Recipe' || (Array.isArray(type) && type.includes('Recipe'))) return node
  return findRecipe(node['@graph']) ?? findRecipe(node.mainEntity)
}

function text(v: Any): string {
  if (v == null) return ''
  if (typeof v === 'string') return v.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
  if (typeof v === 'number') return String(v)
  if (Array.isArray(v)) return text(v[0])
  return text(v.text ?? v.name ?? '')
}

function steps(v: Any): string[] {
  if (!v) return []
  if (typeof v === 'string') return v.split(/\n+|(?<=\.)\s+(?=\d+\.\s)/).map(text).filter(Boolean)
  if (Array.isArray(v)) return v.flatMap(steps)
  // Sections become subheadings, marked with '## ' for the app.
  if (v['@type'] === 'HowToSection') return [v.name ? `## ${text(v.name)}` : '', ...steps(v.itemListElement)].filter(Boolean)
  return [text(v)].filter(Boolean)
}

function imageUrl(v: Any): string | null {
  if (!v) return null
  if (typeof v === 'string') return v
  if (Array.isArray(v)) return imageUrl(v[0])
  return v.url ?? v.contentUrl ?? null
}

/** ISO 8601 duration ("PT1H30M") to minutes. */
function minutes(v: Any): number | null {
  const m = typeof v === 'string' && v.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/)
  if (!m) return null
  const total = Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0)
  return total || null
}

async function toDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (recipe importer)' } })
    const type = res.headers.get('content-type') ?? ''
    if (!res.ok || !type.startsWith('image/')) return null
    const buf = new Uint8Array(await res.arrayBuffer())
    if (buf.length > 8_000_000) return null
    let bin = ''
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000))
    return `data:${type.split(';')[0]};base64,${btoa(bin)}`
  } catch {
    return null
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const { url } = await req.json()
    const target = new URL(url)
    if (!['http:', 'https:'].includes(target.protocol)) return json({ error: 'Invalid URL' }, 400)

    const res = await fetch(target, { headers: { 'User-Agent': 'Mozilla/5.0 (recipe importer)', 'Accept-Language': 'nb,no,en' } })
    if (!res.ok) return json({ error: `The page answered ${res.status}` }, 502)
    const html = await res.text()

    let recipe: Any = null
    for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      try {
        recipe = findRecipe(JSON.parse(m[1].trim()))
        if (recipe) break
      } catch { /* ignore broken blocks */ }
    }
    if (!recipe) return json({ error: 'No recipe found on that page' }, 422)

    const keywords = Array.isArray(recipe.keywords) ? recipe.keywords : String(recipe.keywords ?? '').split(',')
    const category = [recipe.recipeCategory, recipe.recipeCuisine].flat().filter(Boolean)
    const img = imageUrl(recipe.image)

    return json({
      name: text(recipe.name),
      description: text(recipe.description),
      servings: parseInt(text(recipe.recipeYield)) || null,
      prep_minutes: minutes(recipe.prepTime),
      cook_minutes: minutes(recipe.cookTime) ?? (recipe.prepTime ? null : minutes(recipe.totalTime)),
      ingredients: (recipe.recipeIngredient ?? recipe.ingredients ?? []).map(text).filter(Boolean),
      steps: steps(recipe.recipeInstructions),
      tags: [...category, ...keywords].map((k: Any) => text(k).toLowerCase()).filter(Boolean).slice(0, 8),
      image: img ? await toDataUrl(new URL(img, target).toString()) : null,
      source_url: target.toString(),
    })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 400)
  }
})
