// A card in words, for the editors: what it is to the learner, when it comes
// back, how well it holds, how it was rated.
import { formatInterval, type Rating } from '@recall/core'
import type { CardSummary } from './types.ts'
import { dirState, STATE_NAMES } from './wordFilter.ts'

export const RATING_NAMES: Record<Rating, string> = { 1: 'Again', 2: 'Hard', 3: 'Good', 4: 'Easy' }

// "6h", "4.2d", "45d".
const days = (n: number) => (n < 1 ? `${Math.round(n * 24)}h` : `${n < 10 ? +n.toFixed(1) : Math.round(n)}d`)

// "Known · due in 8d" and, once studied, "Recall 95% · stability 13d · 2 lapses".
export function cardLines(c: CardSummary, now = new Date()): { line: string; detail: string } {
  const state = dirState(c)!
  if (state === 'off') return { line: 'Off in the deck settings', detail: '' }
  if (state === 'new') return { line: 'Not studied yet', detail: '' }
  const due = new Date(c.due)
  const line = state === 'suspended' ? 'Suspended' : `${STATE_NAMES[state]} · ${due <= now ? 'due now' : `due in ${formatInterval(now, due)}`}`
  if (c.state === 'new') return { line, detail: '' }
  const stability = `tability ${days(c.stability)}`
  return {
    line,
    detail: [
      c.retrievability === null ? `S${stability}` : `Recall ${Math.round(c.retrievability * 100)}% · s${stability}`,
      ...(c.lapses ? [`${c.lapses} ${c.lapses === 1 ? 'lapse' : 'lapses'}`] : []),
    ].join(' · '),
  }
}
