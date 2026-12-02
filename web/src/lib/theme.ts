// Manual light/dark override and visual palette style on top of
// prefers-color-scheme. Telegram sets data-theme and inline colours itself.
export type ThemeChoice = 'auto' | 'light' | 'dark'
export type StyleChoice = 'atelier' | 'lexicon' | 'swiss' | 'botanical'

export interface StyleMeta {
  id: StyleChoice
  name: string
  note: string
  bg: [light: string, dark: string]
  dots: [paper: string, card: string, accent: string]
}

export const STYLES: readonly StyleMeta[] = [
  { id: 'atelier', name: 'Atelier', note: 'Warm stone & espresso', bg: ['#f4f2ed', '#141312'], dots: ['#f4f2ed', '#fcfbf9', '#26221e'] },
  { id: 'lexicon', name: 'Lexicon', note: 'Vellum & serif headwords', bg: ['#f6f0e5', '#161311'], dots: ['#f6f0e5', '#fffdf8', '#6e2b4e'] },
  { id: 'swiss', name: 'Swiss', note: 'Studio grid & cobalt', bg: ['#eceef2', '#0e1014'], dots: ['#eceef2', '#ffffff', '#363ad4'] },
  { id: 'botanical', name: 'Botanical', note: 'Sage linen & dusk ink', bg: ['#edf1ec', '#111614'], dots: ['#edf1ec', '#fafbf9', '#4c458c'] },
]

export function isStyle(v: string | null | undefined): v is StyleChoice {
  return v === 'atelier' || v === 'lexicon' || v === 'swiss' || v === 'botanical'
}

export function loadTheme(): ThemeChoice {
  try {
    const v = localStorage.getItem('theme')
    return v === 'light' || v === 'dark' ? v : 'auto'
  } catch {
    return 'auto'
  }
}

export function loadStyle(): StyleChoice {
  try {
    const v = localStorage.getItem('style')
    return isStyle(v) ? v : 'atelier'
  } catch {
    return 'atelier'
  }
}

function syncThemeColor(theme: ThemeChoice, style: StyleChoice) {
  if (typeof document === 'undefined') return
  const meta = STYLES.find((s) => s.id === style) ?? STYLES[0]!
  const [light, dark] = meta.bg
  const tags = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
  tags.forEach((el) => {
    const media = el.getAttribute('media') ?? ''
    if (theme === 'light') el.content = light
    else if (theme === 'dark') el.content = dark
    else el.content = media.includes('dark') ? dark : light
  })
}

export function applyTheme(choice: ThemeChoice, persist = true) {
  if (typeof document !== 'undefined') {
    const root = document.documentElement
    if (choice === 'auto') delete root.dataset.theme
    else root.dataset.theme = choice
    const curStyle = isStyle(root.dataset.style) ? root.dataset.style : loadStyle()
    syncThemeColor(choice, curStyle)
  }
  if (!persist) return
  try {
    if (choice === 'auto') localStorage.removeItem('theme')
    else localStorage.setItem('theme', choice)
  } catch {
    // Storage unavailable; the choice lasts for this page load.
  }
}

export function applyStyle(style: StyleChoice, persist = true) {
  if (typeof document !== 'undefined') {
    const root = document.documentElement
    root.dataset.style = style
    const curTheme = root.dataset.theme === 'light' || root.dataset.theme === 'dark' ? root.dataset.theme : 'auto'
    syncThemeColor(curTheme, style)
  }
  if (!persist) return
  try {
    if (style === 'atelier') localStorage.removeItem('style')
    else localStorage.setItem('style', style)
  } catch {
    // Storage unavailable; the choice lasts for this page load.
  }
}

// Startup hook: applies saved preferences, with optional ?theme= and ?style=
// query overrides for transient previewing without touching localStorage.
export function initAppearance(search = typeof location !== 'undefined' ? location.search : '') {
  const q = new URLSearchParams(search)
  const qt = q.get('theme')
  const qs = q.get('style')
  const theme: ThemeChoice = qt === 'light' || qt === 'dark' || qt === 'auto' ? qt : loadTheme()
  const style: StyleChoice = isStyle(qs) ? qs : loadStyle()
  applyStyle(style, false)
  applyTheme(theme, false)
}
