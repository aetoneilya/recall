import { describe, expect, it } from 'vitest'
import { bottomIn } from './offset.ts'

const box = (offsetTop: number, offsetHeight: number, offsetParent: unknown = null) => ({ offsetTop, offsetHeight, offsetParent })

describe('bottomIn', () => {
  it('is the element’s bottom from the top of the box', () => {
    const body = box(48, 500)
    expect(bottomIn(box(300, 60, body), body)).toBe(360)
  })

  it('adds up the ancestors an animation made positioning parents', () => {
    const body = box(48, 500)
    const rising = box(200, 300, body)
    expect(bottomIn(box(40, 60, rising), body)).toBe(300)
  })

  it('counts nothing above the box', () => {
    const page = box(0, 800)
    const body = box(48, 500, page)
    expect(bottomIn(body, body)).toBe(500)
  })
})
