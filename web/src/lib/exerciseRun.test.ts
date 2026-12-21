import { describe, expect, it } from 'vitest'
import { reviewItems } from './exerciseRun.ts'

const all = [
  { id: 'a', type: 'choose' },
  { id: 'w', type: 'write' },
  { id: 'b', type: 'spot' },
] as const
const ids = (o: Parameters<typeof reviewItems>[1]) => reviewItems(all, o).map((e) => e.id)

describe('reviewItems', () => {
  it('goes through every item where a sentence can be graded', () => {
    expect(ids({ canGrade: true })).toEqual(['a', 'w', 'b'])
  })
  it('leaves the written one out without a grader, so no task is shown that has no way to be answered', () => {
    expect(ids({ canGrade: false })).toEqual(['a', 'b'])
  })
  it('leaves out one passed over or not checked', () => {
    expect(ids({ canGrade: true, skipped: ['w'] })).toEqual(['a', 'b'])
  })
  it('keeps an answered one in its place when the connection goes', () => {
    const answered = [{ id: 'a' }, { id: 'w' }]
    expect(ids({ canGrade: false, answered })).toEqual(['a', 'w', 'b'])
    expect(ids({ canGrade: false, answered: [{ id: 'a' }] })).toEqual(['a', 'b'])
  })
  it('is empty when nothing can be asked: the rule is then a plain question', () => {
    expect(reviewItems([all[1]], { canGrade: false })).toEqual([])
  })
})
