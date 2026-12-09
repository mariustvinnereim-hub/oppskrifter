import { createContext, useContext, useState, type ReactNode } from 'react'

const en = {
  appName: 'Handleliste',
  recipes: 'Recipes',
  profile: 'Profile',
  signOut: 'Sign out',
  signIn: 'Sign in',
  email: 'Email',
  password: 'Password',
  forgotPassword: 'Forgot password?',
  sendLink: 'Send me a sign-in link',
  linkSent: 'Check your email for a sign-in link.',
  backToSignIn: 'Back to sign in',
  invitedOnly: 'Ask a family member to invite you.',
  mine: 'Mine',
  everyone: 'Everyone',
  search: 'Search recipes',
  allUsers: 'All users',
  clearFilters: 'Clear filters',
  newRecipe: 'New recipe',
  noRecipes: 'No recipes yet.',
  noMatches: 'No recipes match the filters.',
  by: 'by',
  servings: 'Servings',
  ingredients: 'Ingredients',
  procedure: 'Procedure',
  edit: 'Edit',
  delete: 'Delete',
  confirmDelete: 'Delete this recipe? This cannot be undone.',
  save: 'Save',
  saving: 'Saving…',
  cancel: 'Cancel',
  name: 'Name',
  tags: 'Tags',
  addTag: 'Add tag and press Enter',
  image: 'Image',
  chooseImage: 'Choose image',
  removeImage: 'Remove image',
  amount: 'Amount',
  unit: 'Unit',
  ingredient: 'Ingredient',
  addIngredient: 'Add ingredient',
  step: 'Step',
  addStep: 'Add step',
  remove: 'Remove',
  moveUp: 'Move up',
  moveDown: 'Move down',
  baseServingsHelp: 'The amounts you enter are for this many servings.',
  displayName: 'Display name',
  defaultServings: 'Default servings',
  defaultServingsHelp: 'Recipes open scaled to this, and new recipes start with it.',
  language: 'Language',
  theme: 'Colour theme',
  themeHelp: 'Saved on this device.',
  themes: { system: 'Automatic', light: 'Light', dark: 'Dark', sage: 'Sage', terracotta: 'Terracotta', ocean: 'Ocean', aurora: 'Northern lights', campfire: 'Campfire' },
  newPassword: 'New password',
  changePassword: 'Change password',
  passwordChanged: 'Password changed.',
  saved: 'Saved.',
  notFound: 'Recipe not found.',
  loading: 'Loading…',
  decrease: 'Fewer servings',
  increase: 'More servings',
  notConfigured: 'The app is not connected to a database yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
}

type Dict = typeof en

const no: Dict = {
  appName: 'Handleliste',
  recipes: 'Oppskrifter',
  profile: 'Profil',
  signOut: 'Logg ut',
  signIn: 'Logg inn',
  email: 'E-post',
  password: 'Passord',
  forgotPassword: 'Glemt passord?',
  sendLink: 'Send meg en innloggingslenke',
  linkSent: 'Sjekk e-posten din for en innloggingslenke.',
  backToSignIn: 'Tilbake til innlogging',
  invitedOnly: 'Be et familiemedlem om å invitere deg.',
  mine: 'Mine',
  everyone: 'Alle',
  search: 'Søk i oppskrifter',
  allUsers: 'Alle brukere',
  clearFilters: 'Nullstill filtre',
  newRecipe: 'Ny oppskrift',
  noRecipes: 'Ingen oppskrifter ennå.',
  noMatches: 'Ingen oppskrifter passer filtrene.',
  by: 'av',
  servings: 'Porsjoner',
  ingredients: 'Ingredienser',
  procedure: 'Fremgangsmåte',
  edit: 'Rediger',
  delete: 'Slett',
  confirmDelete: 'Slette denne oppskriften? Dette kan ikke angres.',
  save: 'Lagre',
  saving: 'Lagrer…',
  cancel: 'Avbryt',
  name: 'Navn',
  tags: 'Stikkord',
  addTag: 'Skriv stikkord og trykk Enter',
  image: 'Bilde',
  chooseImage: 'Velg bilde',
  removeImage: 'Fjern bilde',
  amount: 'Mengde',
  unit: 'Enhet',
  ingredient: 'Ingrediens',
  addIngredient: 'Legg til ingrediens',
  step: 'Steg',
  addStep: 'Legg til steg',
  remove: 'Fjern',
  moveUp: 'Flytt opp',
  moveDown: 'Flytt ned',
  baseServingsHelp: 'Mengdene du skriver inn gjelder for så mange porsjoner.',
  displayName: 'Visningsnavn',
  defaultServings: 'Standard porsjoner',
  defaultServingsHelp: 'Oppskrifter åpnes skalert til dette, og nye oppskrifter starter med det.',
  language: 'Språk',
  theme: 'Fargetema',
  themeHelp: 'Lagres på denne enheten.',
  themes: { system: 'Automatisk', light: 'Lyst', dark: 'Mørkt', sage: 'Salvie', terracotta: 'Terrakotta', ocean: 'Hav', aurora: 'Nordlys', campfire: 'Bål' },
  newPassword: 'Nytt passord',
  changePassword: 'Bytt passord',
  passwordChanged: 'Passordet er endret.',
  saved: 'Lagret.',
  notFound: 'Fant ikke oppskriften.',
  loading: 'Laster…',
  decrease: 'Færre porsjoner',
  increase: 'Flere porsjoner',
  notConfigured: 'Appen er ikke koblet til en database ennå. Legg inn VITE_SUPABASE_URL og VITE_SUPABASE_ANON_KEY.',
}

export type Lang = 'no' | 'en'
const dicts: Record<Lang, Dict> = { no, en }
const locales: Record<Lang, string> = { no: 'nb-NO', en: 'en-GB' }

const DEFAULT_LANG: Lang = (import.meta.env.VITE_DEFAULT_LANG as Lang) === 'en' ? 'en' : 'no'

interface I18n {
  t: Dict
  lang: Lang
  locale: string
  setLang: (l: Lang) => void
}

const Ctx = createContext<I18n | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem('lang')
    return saved === 'en' || saved === 'no' ? saved : DEFAULT_LANG
  })
  const setLang = (l: Lang) => {
    localStorage.setItem('lang', l)
    document.documentElement.lang = l === 'no' ? 'nb' : 'en'
    setLangState(l)
  }
  return <Ctx.Provider value={{ t: dicts[lang], lang, locale: locales[lang], setLang }}>{children}</Ctx.Provider>
}

export function useI18n(): I18n {
  const v = useContext(Ctx)
  if (!v) throw new Error('useI18n outside provider')
  return v
}
