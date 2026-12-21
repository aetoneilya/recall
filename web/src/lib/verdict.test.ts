import { checkAnswer, type DiffPart } from '@recall/core'
import { describe, expect, it } from 'vitest'
import { verdict } from './verdict.ts'

const text = (parts: DiffPart[] | null) => parts?.map((p) => (p.same ? p.text : `[${p.text}]`)).join('') ?? null
type AnswerWord = Parameters<typeof checkAnswer>[1]
const loathe: AnswerWord = { term: 'to loathe', translations: ['ненавидеть', 'питать отвращение'] }
const see = (typed: string, word = loathe, dir: 'forward' | 'reverse' = 'reverse') => {
  const v = verdict(typed, checkAnswer(typed, word, dir), dir === 'forward' ? word.translations[0]! : word.term)
  return { answer: text(v.answer), typed: text(v.typed), other: text(v.other) }
}

describe('verdict', () => {
  it('shows just the answer when nothing was typed or it was right', () => {
    expect(verdict('', null, 'to loathe')).toEqual({ answer: [{ text: 'to loathe', same: true }], typed: null, other: null })
    expect(see('')).toEqual({ answer: 'to loathe', typed: null, other: null })
    expect(see('loathe')).toEqual({ answer: 'to loathe', typed: null, other: null })
  })

  it('marks the missed letters in the answer itself, with the "to " that wasn’t typed', () => {
    expect(see('to loath')).toEqual({ answer: 'to loath[e]', typed: 'to loath', other: null })
    expect(see('loithe')).toEqual({ answer: 'to lo[a]the', typed: 'lo[i]the', other: null })
  })

  it('leaves spaces outside of the marks', () => {
    const word: AnswerWord = { term: "to hold one's tongue", translations: ['держать язык за зубами'] }
    expect(see('hold tongue', word).answer).toBe("to hold [one's] tongue")
  })

  it('compares nothing with a different word', () => {
    expect(see('disgust')).toEqual({ answer: 'to loathe', typed: 'disgust', other: null })
    expect(see('кошка', loathe, 'forward')).toEqual({ answer: 'ненавидеть', typed: 'кошка', other: null })
  })

  it('names the other accepted answer it was compared with', () => {
    expect(see('питать отвращение', loathe, 'forward')).toEqual({ answer: 'ненавидеть', typed: null, other: 'питать отвращение' })
    expect(see('питать отврашение', loathe, 'forward')).toEqual({ answer: 'ненавидеть', typed: 'питать отвра[ш]ение', other: 'питать отвра[щ]ение' })
  })
})
