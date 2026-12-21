import { describe, expect, it } from 'vitest'
import { bandRows, duration, monthChange, monthMarks, signed, stateRows } from './progress.ts'
import type { ActivityDay, Dashboard } from './types.ts'

const days = (from: string, n: number): ActivityDay[] =>
  Array.from({ length: n }, (_, i) => ({ day: new Date(Date.parse(`${from}T12:00:00Z`) + i * 86400_000).toISOString().slice(0, 10), reviews: 0, again: 0, timeMs: 0 }))

describe('progress numbers', () => {
  it('compares known words with a month ago, once there is a month', () => {
    const growth = (...known: number[]) => known.map((n, i) => ({ date: `2026-10-0${i + 1}`, known: n }))
    expect(monthChange(growth(10, 12, 15, 15, 17))).toBe(7)
    expect(monthChange(growth(9, 10, 12, 15, 15, 6))).toBe(-4)
    expect(monthChange(growth(10, 12, 15, 15))).toBeNull()
    expect([signed(1200), signed(-4), signed(0)]).toEqual(['+1,200', '−4', '±0'])
  })

  it('tells time in hours and minutes', () => {
    expect([duration(29_000), duration(90_000), duration(3_600_000), duration(11_820_000)]).toEqual(['0 min', '2 min', '1 h', '3 h 17 min'].map((t) => t.replaceAll(' ', '\u00a0')))
  })

  it('lines both directions up by state; suspended only when some are', () => {
    const d = (p: Partial<Dashboard['counts']['directions']['forward']> = {}) => ({ enabled: true, new: 0, learning: 0, known: 0, fading: 0, suspended: 0, ...p })
    expect(stateRows({ forward: d({ new: 10, known: 3 }), reverse: d({ new: 11 }) })).toEqual([
      { state: 'new', forward: 10, reverse: 11 },
      { state: 'learning', forward: 0, reverse: 0 },
      { state: 'known', forward: 3, reverse: 0 },
      { state: 'fading', forward: 0, reverse: 0 },
    ])
    expect(stateRows({ forward: d(), reverse: d({ suspended: 2 }) }).at(-1)).toEqual({ state: 'suspended', forward: 0, reverse: 2 })
  })

  it('names the frequency bands and ends with the last one in use', () => {
    const band = (from: number, to: number, words: number) => ({ from, to, words, known: 0 })
    const bands = [band(1, 1000, 0), band(1001, 2000, 3), band(2001, 5000, 0), band(5001, 10000, 2), band(10001, 20000, 0), band(20001, 30000, 0)]
    expect(bandRows(bands).map((b) => [b.name, b.words])).toEqual([['Top 1k', 0], ['1–2k', 3], ['2–5k', 0], ['5–10k', 2]])
    expect(bandRows([band(1, 1000, 0)])).toEqual([])
  })
})

describe('the heatmap months', () => {
  it('names a month over the week it starts in', () => {
    // 2026-06-22 is a Monday; 1 July is the Wednesday of the second week.
    expect(monthMarks(days('2026-06-22', 70))).toEqual([{ col: 1, name: 'Jul' }, { col: 5, name: 'Aug' }])
    // Off a Thursday: the first week starts three cells down.
    expect(monthMarks(days('2026-06-04', 60)).map((m) => [m.col, m.name])).toEqual([[0, 'Jun'], [4, 'Jul']])
  })

  it('leaves out a month too short for its name at either end', () => {
    // June has a week left, and 1 September is in the last week.
    expect(monthMarks(days('2026-06-24', 70)).map((m) => m.name)).toEqual(['Jul', 'Aug'])
    expect(monthMarks([])).toEqual([])
  })
})
