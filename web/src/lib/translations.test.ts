import { describe, expect, it } from 'vitest'
import { rewrite } from './translations.ts'

describe('rewrite', () => {
  const list = ['хмурится', 'насупиться', 'морщиться']
  it('fixes a typo where it is: the main one stays the main one', () => {
    expect(rewrite(list, 0, 'хмуриться')).toEqual(['хмуриться', 'насупиться', 'морщиться'])
  })
  it('keeps commas and tidies the spacing', () => {
    expect(rewrite(list, 1, '  сдвигать брови,  сердиться ')).toEqual(['хмурится', 'сдвигать брови, сердиться', 'морщиться'])
  })
  it('emptied, it goes', () => {
    expect(rewrite(list, 1, '  ')).toEqual(['хмурится', 'морщиться'])
  })
  it('made the same as another one, it goes; its own case may change', () => {
    expect(rewrite(list, 2, 'Насупиться')).toEqual(['хмурится', 'насупиться'])
    expect(rewrite(list, 2, 'Морщиться')).toEqual(['хмурится', 'насупиться', 'Морщиться'])
  })
})
