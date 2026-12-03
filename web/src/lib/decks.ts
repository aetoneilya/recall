import { api } from './app.svelte.ts'
import type { DeckWithCounts } from './types.ts'

// Deck list shared by the screens that only need names and ids; refetched
// after a minute or on demand.
let cached: { at: number; p: Promise<DeckWithCounts[]> } | null = null

export function getDecks(force = false): Promise<DeckWithCounts[]> {
  if (force || !cached || Date.now() - cached.at > 60_000) {
    const p = api.decks()
    cached = { at: Date.now(), p }
    p.catch(() => (cached = null))
  }
  return cached.p
}

// A deck with languages takes words; the bundled offline dictionary is EN↔RU.
export const hasDeckLanguages = (d: { targetLang: string | null; nativeLang: string | null }) => !!d.targetLang && !!d.nativeLang
export const isEnRuDeck = (d?: { targetLang: string | null; nativeLang: string | null } | null) =>
  !d || ((d.targetLang ?? 'en') === 'en' && (d.nativeLang ?? 'ru') === 'ru')
