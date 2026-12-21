import { describe, expect, it } from 'vitest'
import { cardLines } from './cardText.ts'
import type { CardSummary } from './types.ts'

const now = new Date('2026-10-21T12:00:00Z')
const card = (over: Partial<CardSummary> = {}): CardSummary => ({
  id: 'cd_1', direction: 'forward', enabled: true, suspended: false, state: 'review', due: '2026-10-29T12:00:00Z',
  stability: 13.2, difficulty: 5, reps: 8, lapses: 0, lastReview: '2026-10-20T12:00:00Z', retrievability: 0.95, ...over,
})

describe('a card in words', () => {
  it('says what it is and when it comes back', () => {
    expect(cardLines(card(), now)).toEqual({ line: 'Known · due in 8d', detail: 'Recall 95% · stability 13d' })
    expect(cardLines(card({ retrievability: 0.8, lapses: 2, stability: 4.25, due: '2026-10-21T11:00:00Z' }), now)).toEqual({
      line: 'Fading · due now',
      detail: 'Recall 80% · stability 4.3d · 2 lapses',
    })
    expect(cardLines(card({ state: 'learning', retrievability: null, stability: 0.25, lapses: 1, due: '2026-10-21T12:10:00Z' }), now)).toEqual({
      line: 'Learning · due in 10m',
      detail: 'Stability 6h · 1 lapse',
    })
  })

  it('has nothing to add for a card not studied, and keeps the memory of one put aside', () => {
    expect(cardLines(card({ state: 'new', retrievability: null }), now)).toEqual({ line: 'Not studied yet', detail: '' })
    expect(cardLines(card({ suspended: true }), now)).toEqual({ line: 'Suspended', detail: 'Recall 95% · stability 13d' })
    expect(cardLines(card({ suspended: true, state: 'new', retrievability: null }), now).detail).toBe('')
    expect(cardLines(card({ enabled: false }), now)).toEqual({ line: 'Off in the deck settings', detail: '' })
  })
})
