// Grammar gets at most one card in any ten consecutive ratings.
import { tagMatches } from './tags.ts'
import type { CardFacts } from './types.ts'

export const GRAMMAR_GAP_CARDS = 9

export function isGrammar(card: CardFacts): boolean {
  return card.type === 'rule' || card.tags.some((tag) => tagMatches('Grammar', tag))
}

// How many grammar cards can fit around `others` non-grammar cards, given
// the recent ratings. Time alone never opens a slot. Older caches have no flag.
export function grammarSlots(others: number, recent: readonly { grammar?: boolean }[]): number {
  const last = recent.findLastIndex((s) => s.grammar)
  const since = last < 0 ? GRAMMAR_GAP_CARDS : Math.min(GRAMMAR_GAP_CARDS, recent.length - 1 - last)
  return Math.floor((since + others) / GRAMMAR_GAP_CARDS)
}
