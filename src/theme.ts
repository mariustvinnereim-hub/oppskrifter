export const THEMES = [
  { id: 'system', colors: ['#fafaf8', '#161615', '#2f6f4f'] },
  { id: 'light', colors: ['#fafaf8', '#ffffff', '#2f6f4f'] },
  { id: 'dark', colors: ['#161615', '#1f1f1d', '#6fbf94'] },
  { id: 'sage', colors: ['#f3f5ef', '#dbe2d3', '#4f7356'] },
  { id: 'terracotta', colors: ['#faf4ee', '#ecdccf', '#b4532f'] },
  { id: 'ocean', colors: ['#f2f7fa', '#d6e3ec', '#1b6e8f'] },
  { id: 'aurora', colors: ['#0f1a24', '#162432', '#5fd3a6'] },
  { id: 'campfire', colors: ['#1e1714', '#2a201b', '#e8915a'] },
] as const

export type ThemeId = (typeof THEMES)[number]['id']

export function getTheme(): ThemeId {
  const saved = localStorage.getItem('theme')
  return THEMES.some((t) => t.id === saved) ? (saved as ThemeId) : 'system'
}

export function applyTheme(id: ThemeId) {
  localStorage.setItem('theme', id)
  document.documentElement.dataset.theme = id
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--surface').trim()
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg || '#ffffff')
}
