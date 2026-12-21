import { cleanExercise, type ExerciseInput } from '@recall/core'
import { describe, expect, it } from 'vitest'
import { answerLine, exerciseProblem, historyLine, splitOptions } from './exerciseText.ts'

describe("an exercise's answer in one line", () => {
  const e = { answer: 'since', accepted: [], options: ['for', 'since', 'in'], wrong: null, rubric: null }

  it('leads with the right one, then the other options', () => {
    expect(answerLine({ ...e, type: 'choose' })).toEqual({ was: '', right: 'since', rest: 'for · in' })
    expect(answerLine({ ...e, type: 'spot', answer: 'gets', wrong: 'get', options: ['gets'] })).toEqual({ was: 'get', right: 'gets', rest: '' })
  })

  it('says how a written one is graded, and marks the old typed ones', () => {
    expect(answerLine({ ...e, type: 'write', answer: '', options: [], rubric: 'Past Simple' })).toEqual({ was: '', right: '', rest: 'Graded by ChatGPT · Past Simple' })
    expect(answerLine({ ...e, type: 'gap', accepted: ['ever since'], options: [] }).rest).toBe('ever since · typed (legacy)')
  })
})

describe('how an exercise has gone', () => {
  const e = { status: 'active' as const, needsReview: false, correctCount: 0, wrongCount: 0 }

  it('is empty until it is answered', () => {
    expect(historyLine(e)).toBe('')
    expect(historyLine({ ...e, correctCount: 3, wrongCount: 1 })).toBe('3 of 4 correct')
  })

  it('says it is left out, or worth a look', () => {
    expect(historyLine({ ...e, status: 'flagged', wrongCount: 1 })).toBe('Left out of reviews · 0 of 1 correct')
    expect(historyLine({ ...e, needsReview: true })).toBe('You said “I was right”')
  })
})

describe('the add form', () => {
  it('reads options as they will be saved', () => {
    expect(splitOptions(' at; in ;; in;  - ')).toEqual(['at', 'in', '—'])
    expect(splitOptions('')).toEqual([])
  })

  it('puts every refusal it can meet in plain words', () => {
    const choose: ExerciseInput = { type: 'choose', prompt: 'See you ___ Monday.', answer: 'on', options: ['on', 'at'] }
    const spot: ExerciseInput = { type: 'spot', prompt: 'His shoes gets wet.', answer: 'get', options: ['get'], wrong: 'gets' }
    const refused: ExerciseInput[] = [
      { ...choose, prompt: 'See you on Monday.' },
      { ...choose, options: ['on'] },
      { ...spot, prompt: 'His shoes ___ wet.' },
      { ...spot, wrong: 'wets' },
      { ...spot, options: ['get', 'a', 'b', 'c', 'd'] },
      { ...spot, options: ['get', 'gets'] },
    ]
    for (const input of refused) {
      const r = cleanExercise(input)
      if (!('error' in r)) throw new Error(`accepted: ${JSON.stringify(input)}`)
      expect(exerciseProblem(r.error)).not.toBe(r.error)
    }
    expect(exerciseProblem('something new')).toBe('something new')
  })
})
