import { describe, expect, it } from 'vitest'
import { isStyle, STYLES } from './theme.ts'

describe('theme styles', () => {
  it('recognises the four curated visual styles and rejects unknown values', () => {
    for (const s of STYLES) expect(isStyle(s.id)).toBe(true)
    expect(isStyle('unknown')).toBe(false)
    expect(isStyle(null)).toBe(false)
    expect(isStyle('')).toBe(false)
  })

  it('defines light and dark canvas colors for every style', () => {
    for (const s of STYLES) {
      expect(s.bg[0]).toMatch(/^#[0-9a-f]{6}$/i)
      expect(s.bg[1]).toMatch(/^#[0-9a-f]{6}$/i)
      expect(s.dots).toHaveLength(3)
    }
  })
})
