import { describe, expect, it } from 'vitest'
import { GRAMMAR_GAP_CARDS, grammarSlots, isGrammar } from './pacing.ts'

describe('grammar pacing', () => {
  it('includes exercise rules and Grammar theory, matching tag boundaries', () => {
    expect(isGrammar({ type: 'rule', tags: [] })).toBe(true)
    expect(isGrammar({ type: 'fact', tags: ['Grammar'] })).toBe(true)
    expect(isGrammar({ type: 'fact', tags: ['claude', 'Grammar/Tenses'] })).toBe(true)
    expect(isGrammar({ type: 'fact', tags: ['Grammarly'] })).toBe(false)
    expect(isGrammar({ type: 'word', tags: [] })).toBe(false)
    expect(isGrammar({ type: 'fact', tags: ['Concurrency'] })).toBe(false)
  })

  it('requires nine non-grammar ratings between grammar cards', () => {
    expect(GRAMMAR_GAP_CARDS).toBe(9)
    expect(grammarSlots(0, [])).toBe(1)
    for (let n = 0; n <= 9; n++) {
      const recent = [{ grammar: true }, ...Array.from({ length: n }, () => ({ grammar: false }))]
      expect(grammarSlots(0, recent)).toBe(n === 9 ? 1 : 0)
      expect(grammarSlots(9 - n, recent)).toBe(1)
    }
  })

  it('counts only grammar slots that other cards can support in a round', () => {
    expect(grammarSlots(0, [{ grammar: true }])).toBe(0)
    expect(grammarSlots(8, [])).toBe(1)
    expect(grammarSlots(9, [])).toBe(2)
    expect(grammarSlots(18, [{ grammar: true }])).toBe(2)
    // Caches without grammar flags still load.
    expect(grammarSlots(0, [{}])).toBe(1)
  })
})
