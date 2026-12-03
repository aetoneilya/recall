// Manual light/dark override, visual colour palette, and word typeface on top
// of prefers-color-scheme. Telegram sets data-theme and inline colours itself,
// while word-font stays active everywhere.
export type ThemeChoice = 'auto' | 'light' | 'dark'
export type StyleChoice = 'nordic' | 'indigo' | 'berry' | 'mono'
export type WordFontChoice = 'sans' | 'serif' | 'rounded' | 'mono'

export interface StyleMeta {
  id: StyleChoice
  name: string
  note: string
  bg: [light: string, dark: string]
  dots: [paper: string, night: string, accent: string]
}

export interface WordFontMeta {
  id: WordFontChoice
  label: string
}

export const DEFAULT_STYLE: StyleChoice = 'nordic'
export const DEFAULT_WORD_FONT: WordFontChoice = 'sans'

export const STYLES: readonly StyleMeta[] = [
  { id: 'nordic', name: 'Nordic Slate', note: 'Cool slate & cornflower', bg: ['#f4f6f9', '#11141c'], dots: ['#f4f6f9', '#181d28', '#3568f5'] },
  { id: 'indigo', name: 'Paper & Indigo', note: 'Warm ivory & iris', bg: ['#f6f5f0', '#131317'], dots: ['#f6f5f0', '#1b1b21', '#4f46e5'] },
  { id: 'berry', name: 'Pearl & Berry', note: 'Pearl paper & rose-plum', bg: ['#f7f4f5', '#141216'], dots: ['#f7f4f5', '#1d1a20', '#b83560'] },
  { id: 'mono', name: 'Monochrome', note: 'Pure ink & silver', bg: ['#f5f5f4', '#101012'], dots: ['#f5f5f4', '#919197', '#18181b'] },
]

export const WORD_FONTS: readonly WordFontMeta[] = [
  { id: 'sans', label: 'Sans' },
  { id: 'serif', label: 'Serif' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'mono', label: 'Mono' },
]

const LEGACY_STYLES: Record<string, StyleChoice> = {
  atelier: 'indigo',
  lexicon: 'berry',
  swiss: 'nordic',
  botanical: 'nordic',
}

export function isStyle(v: string | null | undefined): v is StyleChoice {
  return v === 'nordic' || v === 'indigo' || v === 'berry' || v === 'mono'
}

export function isWordFont(v: string | null | undefined): v is WordFontChoice {
  return v === 'sans' || v === 'serif' || v === 'rounded' || v === 'mono'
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
    if (isStyle(v)) return v
    if (v && v in LEGACY_STYLES) return LEGACY_STYLES[v]!
    return DEFAULT_STYLE
  } catch {
    return DEFAULT_STYLE
  }
}

export function loadWordFont(): WordFontChoice {
  try {
    const v = localStorage.getItem('wordFont')
    return isWordFont(v) ? v : DEFAULT_WORD_FONT
  } catch {
    return DEFAULT_WORD_FONT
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
    if (style === DEFAULT_STYLE) localStorage.removeItem('style')
    else localStorage.setItem('style', style)
  } catch {
    // Storage unavailable; the choice lasts for this page load.
  }
}

export function applyWordFont(font: WordFontChoice, persist = true) {
  if (typeof document !== 'undefined') {
    const root = document.documentElement
    if (font === DEFAULT_WORD_FONT) delete root.dataset.wordFont
    else root.dataset.wordFont = font
  }
  if (!persist) return
  try {
    if (font === DEFAULT_WORD_FONT) localStorage.removeItem('wordFont')
    else localStorage.setItem('wordFont', font)
  } catch {
    // Storage unavailable; the choice lasts for this page load.
  }
}

// Startup hook: applies saved preferences, with optional ?theme=, ?style= and
// ?font= query overrides for transient previewing without touching localStorage.
export function initAppearance(search = typeof location !== 'undefined' ? location.search : '') {
  const q = new URLSearchParams(search)
  const qt = q.get('theme')
  const qs = q.get('style')
  const qf = q.get('font') ?? q.get('wordFont')
  const theme: ThemeChoice = qt === 'light' || qt === 'dark' || qt === 'auto' ? qt : loadTheme()
  const style: StyleChoice = isStyle(qs) ? qs : (qs && qs in LEGACY_STYLES ? LEGACY_STYLES[qs]! : loadStyle())
  const wordFont: WordFontChoice = isWordFont(qf) ? qf : loadWordFont()
  applyStyle(style, false)
  applyTheme(theme, false)
  applyWordFont(wordFont, false)
}
