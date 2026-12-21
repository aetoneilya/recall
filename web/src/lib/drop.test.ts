// Drop and its undo, with the server faked: gone here at once, told to the
// server in order, offline too.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NetworkError } from './api.ts'
import type { WordItem } from './types.ts'

const h = vi.hoisted(() => ({
  // What the server was sent, and how it answers (a promise to wait for).
  sent: [] as unknown[],
  answer: async () => {},
  session: [] as string[],
  undo: null as (() => void) | null,
  flush: () => {},
}))

vi.mock('./app.svelte.ts', async () => {
  const { EditOutbox } = await import('./editOutbox.ts')
  const send = async (id: string, patch: unknown) => {
    h.sent.push([id, patch])
    await h.answer()
  }
  const editOutbox = new EditOutbox({ load: async () => [], save: async () => {} }, { updateWord: send, updateFact: send })
  h.flush = () => void editOutbox.flush()
  return {
    editOutbox,
    flushNow: h.flush,
    kv: { get: async (k: string) => (k === 'words' ? [{ id: 'w1', term: 'to frown', status: 'active' }] : undefined), set: async () => {} },
    status: { wordsVersion: 0, factsVersion: 0 },
    api: {},
  }
})
vi.mock('./review.svelte.ts', () => ({
  session: {
    takeOut: (id: string) => (h.session.push(`out ${id}`), () => h.session.push(`back ${id}`)),
    markStale: () => {},
    refresh: () => h.flush(),
  },
}))
vi.mock('./toast.svelte.ts', () => ({ showToast: (_: string, o?: { action?: { run: () => void } }) => (h.undo = o?.action?.run ?? null), errorText: String }))
vi.mock('./telegram.ts', () => ({ haptic: { impact: () => {} } }))

beforeEach(() => {
  vi.resetModules()
  Object.assign(h, { sent: [], session: [], undo: null, answer: async () => {} })
})

async function open() {
  const { editOutbox } = await import('./app.svelte.ts')
  const { words } = await import('./words.svelte.ts')
  const { dropCard } = await import('./drop.ts')
  return { dropCard, editOutbox, status: () => (words.get('w1') as WordItem | undefined)?.status }
}

describe('dropping a card', () => {
  it('offline it is gone all the same, and the server hears of it later', async () => {
    const { dropCard, editOutbox, status } = await open()
    h.answer = () => Promise.reject(new NetworkError())
    dropCard('word', 'w1', 'to frown')
    expect(h.session).toEqual(['out w1'])
    await vi.waitFor(() => expect(status()).toBe('rejected'))
    expect(editOutbox.get('word', 'w1')).toEqual({ status: 'rejected' })
    h.answer = async () => {}
    await editOutbox.flush()
    expect(editOutbox.size).toBe(0)
    expect(h.sent.at(-1)).toEqual(['w1', { status: 'rejected' }])
  })

  it('undone while the server is still being told: it ends up restored', async () => {
    const { dropCard, editOutbox, status } = await open()
    let release = () => {}
    h.answer = () => new Promise<void>((r) => (release = r))
    dropCard('word', 'w1', 'to frown')
    expect(h.sent).toEqual([['w1', { status: 'rejected' }]])
    h.undo!()
    expect(h.session).toEqual(['out w1', 'back w1'])
    // Never two at once: the restore waits for the drop to be answered.
    expect(h.sent).toHaveLength(1)
    release()
    await vi.waitFor(() => expect(h.sent).toHaveLength(2))
    release()
    await vi.waitFor(() => expect(editOutbox.size).toBe(0))
    expect(h.sent[1]).toEqual(['w1', { status: 'active' }])
    expect(status()).toBe('active')
  })
})
