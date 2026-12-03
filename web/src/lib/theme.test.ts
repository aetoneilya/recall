import { describe, expect, it } from 'vitest'
import { isStyle, isWordFont, STYLES, WORD_FONTS } from './theme.ts'

describe('theme palettes and word fonts', () => {
  it('exposes the four palettes (nordic, indigo, berry, mono) and rejects unknown values', () => {
    expect(STYLES.map((s) => s.id)).toEqual(['nordic', 'indigo', 'berry', 'mono'])
    for (const s of STYLES) expect(isStyle(s.id)).toBe(true)
    expect(isStyle('unknown')).toBe(false)
    expect(isStyle('atelier')).toBe(false)
    expect(isStyle(null)).toBe(false)
    expect(isStyle('')).toBe(false)
  })

  it('defines light and dark canvas colors for every palette', () => {
    for (const s of STYLES) {
      expect(s.bg[0]).toMatch(/^#[0-9a-f]{6}$/i)
      expect(s.bg[1]).toMatch(/^#[0-9a-f]{6}$/i)
      expect(s.dots).toHaveLength(3)
    }
  })

  it('recognises independent word font options and rejects unknown values', () => {
    expect(WORD_FONTS.map((f) => f.id)).toEqual(['sans', 'serif', 'rounded', 'mono'])
    for (const f of WORD_FONTS) expect(isWordFont(f.id)).toBe(true)
    expect(isWordFont('comic')).toBe(false)
    expect(isWordFont(null)).toBe(false)
    expect(isWordFont('')).toBe(false)
  })
})
