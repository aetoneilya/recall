// What the session may claim about a queue: a filter or a deck just picked is
// not "all done" until the server has answered, and the numbers around the
// session's end are the deck's own.
import { newCardState, type QueueItem, type ReviewFilter, type Word } from '@recall/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  offline: false,
  online: true,
  byDeck: {} as Record<string, unknown[]>,
  // The server's filters, set when a save lands.
  filters: {} as Record<string, unknown>,
  // Calls of these wait for their turn: release() lets the oldest go.
  hold: new Set<string>(),
  waiting: [] as { what: string; go: () => void }[],
  forecasts: {} as Record<string, number>,
  asked: [] as string[],
  toasts: [] as string[],
  kv: new Map<string, string>(),
}))

const held = async (what: string) => {
  if (h.hold.has(what)) await new Promise<void>((go) => h.waiting.push({ what, go }))
}
const release = async (what: string) => {
  await vi.waitFor(() => expect(h.waiting.map((w) => w.what)).toContain(what))
  h.waiting.splice(h.waiting.findIndex((w) => w.what === what), 1)[0]!.go()
  for (let k = 0; k < 20; k++) await Promise.resolve()
}

vi.mock('./app.svelte.ts', async () => {
  const { inReviewFilter } = await import('@recall/core')
  const { itemFacts } = await import('./queue.ts')
  // Imported when thrown: each test has its own copy of the modules.
  const net = async () => {
    if (h.offline) throw new (await import('./api.ts')).NetworkError('offline')
  }
  const deck = (id: string) => ({ id, name: id, targetLang: 'en', nativeLang: 'ru', newPerDay: 20, forwardEnabled: true, reverseEnabled: true, typeAnswer: 'off', reviewFilter: h.filters[id] ?? null, createdAt: '' })
  return {
    status: {
      day: { timeZone: 'Europe/Moscow', startHour: 4 },
      get online() {
        return h.online
      },
    },
    flushNow: async () => true,
    scheduleFlush: () => {},
    kv: {
      get: async (k: string) => (h.kv.has(k) ? JSON.parse(h.kv.get(k)!) : undefined),
      set: async (k: string, v: unknown) => void h.kv.set(k, JSON.stringify(v)),
    },
    outbox: { add: () => {}, undo: () => {}, pending: 0, pendingFor: () => false, onCards: () => {} },
    api: {
      queue: async (_n: number, d = 'A') => {
        await held('queue')
        await net()
        const items = ((h.byDeck[d] ?? []) as QueueItem[]).filter((it) => inReviewFilter(h.filters[d] as ReviewFilter, itemFacts(it)))
        return { items, counts: { new: items.length, learning: 0, review: 0 }, decks: ['A', 'B'].map((id) => ({ id, name: id, hasLanguages: true, counts: { new: 0, learning: 0, review: 0 } })) }
      },
      patchDeck: async (id: string, p: { reviewFilter: unknown }) => {
        await held('patch')
        await net()
        h.filters[id] = p.reviewFilter
        return deck(id)
      },
      forecast: async (id: string) => {
        h.asked.push(id)
        await net()
        return [{ day: 'today', due: 99 }, { day: 'tomorrow', due: h.forecasts[id] ?? 0 }]
      },
      reviewOptions: async (id: string) => {
        await net()
        return { counts: { new: (h.byDeck[id] ?? []).length, learning: 0, review: 0 } }
      },
      practice: async () => [],
      decks: async () => ['A', 'B'].map(deck),
    },
  }
})
vi.mock('./decks.ts', async () => {
  const { api } = (await import('./app.svelte.ts')) as unknown as { api: { decks: () => Promise<unknown> } }
  return { getDecks: () => (h.offline ? Promise.reject(new Error('offline')) : api.decks()), hasDeckLanguages: () => true }
})
vi.mock('./toast.svelte.ts', () => ({ showToast: (m: string) => void h.toasts.push(m), errorText: (e: unknown) => String(e) }))
vi.mock('./telegram.ts', () => ({ haptic: { impact: () => {}, notify: () => {}, select: () => {} } }))

const item = (id: string, deckId: string, tags: string[] = []): QueueItem => ({
  kind: 'word',
  card: { id: `cd_${id}`, wordId: id, factId: null, direction: 'forward', suspended: false, schedule: newCardState(new Date('2026-10-01T00:00:00Z')) },
  word: { id, deckId, term: id, pos: 'noun', translations: ['x'], ipa: null, examples: [], note: null, tags, freqRank: null, cefr: null, status: 'active', createdBy: 'user', createdAt: '', updatedAt: '' } as Word,
  deckName: deckId,
})
const X: ReviewFilter = { tags: ['x'] }

async function open(at = '2026-10-21T09:00:00Z') {
  vi.useFakeTimers({ now: new Date(at), toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  const { session } = await import('./review.svelte.ts')
  await session.start()
  return session
}
type Session = Awaited<ReturnType<typeof open>>
const ids = (s: Session) => [...s.queue.learning, ...s.queue.main].map((x) => x.card.id)
const answer = (s: Session, rating: 1 | 2 | 3 | 4) => {
  vi.advanceTimersByTime(300)
  s.reveal()
  vi.advanceTimersByTime(300)
  expect(s.rate(rating)).toBe(true)
}

beforeEach(() => {
  vi.resetModules()
  Object.assign(h, { offline: false, online: true, filters: {}, hold: new Set(), waiting: [], forecasts: {}, asked: [], toasts: [], kv: new Map() })
  h.byDeck = { A: [item('a', 'A', ['x']), item('c', 'A'), item('d', 'A', ['x'])], B: [item('p', 'B')] }
  const store = new Map<string, string>([['reviewDeck', 'A']])
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) })
  vi.stubGlobal('document', { visibilityState: 'visible', addEventListener: () => {} })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('a deck picked', () => {
  it('for the first time here is not known to be empty until its queue arrives', async () => {
    const session = await open()
    h.hold.add('queue')
    session.selectDeck('B')
    expect(session.current).toBeNull()
    expect(session.settling).toBe(true)
    await release('queue')
    expect(session.settling).toBe(false)
    expect(ids(session)).toEqual(['cd_p'])
  })

  it('offline, and never opened here, says so; the deck that is here comes back', async () => {
    const session = await open()
    h.offline = true
    session.selectDeck('B')
    await session.refresh()
    expect(session.settling).toBe(false)
    expect(session.loaded).toBe(false)
    expect(session.error).toBe('offline')
    session.selectDeck('A')
    expect(session.error).toBeNull()
    expect(session.current?.card.id).toBe('cd_a')
  })
})

describe('the first look of the day', () => {
  it('with nothing left over is not "all done" until the server has answered', async () => {
    h.byDeck.A = []
    const evening = await open('2026-10-20T09:00:00Z')
    expect(evening.settling).toBe(false)
    vi.resetModules()
    h.byDeck.A = [item('n', 'A')]
    h.hold.add('queue')
    vi.setSystemTime(new Date('2026-10-21T06:00:00Z'))
    const { session } = await import('./review.svelte.ts')
    const started = session.start()
    await vi.waitFor(() => expect(h.waiting.length).toBe(1))
    expect(session.loaded).toBe(true)
    expect(session.current).toBeNull()
    expect(session.settling).toBe(true)
    await release('queue')
    await started
    expect(session.current?.card.id).toBe('cd_n')
  })

  it('later the same day the summary shows at once', async () => {
    h.byDeck.A = []
    await open('2026-10-21T06:00:00Z')
    vi.resetModules()
    h.hold.add('queue')
    vi.setSystemTime(new Date('2026-10-21T18:00:00Z'))
    const { session } = await import('./review.svelte.ts')
    void session.start()
    await vi.waitFor(() => expect(h.waiting.length).toBe(1))
    expect(session.settling).toBe(false)
  })
})

describe('the review filter', () => {
  it('narrows the queue at once and keeps the card that fits', async () => {
    const session = await open()
    expect(session.current?.card.id).toBe('cd_a')
    h.hold.add('patch')
    const saved = session.setFilter(X)
    expect(session.filter).toEqual(X)
    expect(ids(session)).toEqual(['cd_a', 'cd_d'])
    expect(session.current?.card.id).toBe('cd_a')
    await release('patch')
    expect(await saved).toBe(true)
    expect(h.filters.A).toEqual(X)
  })

  it('cleared, is not "nothing due" while the rest is on its way', async () => {
    h.filters.A = { tags: ['none'] }
    const session = await open()
    expect(session.current).toBeNull()
    expect(session.settling).toBe(false)
    h.hold.add('patch').add('queue')
    const saved = session.setFilter(null)
    expect(session.settling).toBe(true)
    await release('patch')
    expect(session.settling).toBe(true)
    await release('queue')
    await saved
    expect(session.settling).toBe(false)
    expect(ids(session)).toEqual(['cd_a', 'cd_c', 'cd_d'])
  })

  it('refused goes back as it was', async () => {
    const session = await open()
    h.hold.add('patch')
    const saved = session.setFilter(X)
    h.offline = true
    await release('patch')
    expect(await saved).toBe(false)
    expect(session.filter).toBeNull()
    expect(ids(session)).toEqual(['cd_a', 'cd_c', 'cd_d'])
    expect(session.settling).toBe(false)
    expect(h.toasts).toEqual(['Offline — the filter changes when connected'])
  })

  it("known to be offline, doesn't touch the cards", async () => {
    const session = await open()
    h.offline = true
    h.online = false
    const saved = session.setFilter({ tags: ['none'] })
    expect(session.current?.card.id).toBe('cd_a')
    expect(await saved).toBe(false)
    expect(ids(session)).toEqual(['cd_a', 'cd_c', 'cd_d'])
  })

  it('changed twice in a row ends on the later one', async () => {
    const session = await open()
    h.hold.add('patch')
    const first = session.setFilter({ tags: ['none'] })
    const second = session.setFilter(X)
    await release('patch')
    // The first save has landed: the screen stays with the second.
    expect(session.filter).toEqual(X)
    await release('patch')
    await Promise.all([first, second])
    expect(session.filter).toEqual(X)
    expect(ids(session)).toEqual(['cd_a', 'cd_d'])
  })

  it("isn't undone by a refresh that asked before it was saved", async () => {
    const session = await open()
    h.hold.add('patch')
    const saved = session.setFilter(X)
    vi.advanceTimersByTime(50)
    await session.refresh()
    expect(session.filter).toEqual(X)
    expect(ids(session)).toEqual(['cd_a', 'cd_d'])
    await release('patch')
    await saved
  })

  it('tells what it leaves out of the deck today', async () => {
    const session = await open()
    expect(await session.leftOut()).toBeNull()
    await session.setFilter(X)
    expect(await session.leftOut()).toBe(1)
    h.offline = true
    expect(await session.leftOut()).toBeNull()
  })
})

describe("tomorrow's reviews", () => {
  it("are the deck's own, and asked again after a rating", async () => {
    h.forecasts = { A: 4, B: 7 }
    const session = await open()
    expect(await session.tomorrow()).toBe(4)
    expect(await session.tomorrow()).toBe(4)
    expect(h.asked).toEqual(['A'])
    session.selectDeck('B')
    await session.refresh()
    expect(await session.tomorrow()).toBe(7)
    session.selectDeck('A')
    await session.refresh()
    answer(session, 3)
    h.forecasts.A = 5
    vi.advanceTimersByTime(10)
    expect(await session.tomorrow()).toBe(5)
    // Offline: the last answer for this deck.
    answer(session, 3)
    h.offline = true
    expect(await session.tomorrow()).toBe(5)
  })

  it('read as one number with what is left from today', async () => {
    const { tomorrowText } = await import('./review.svelte.ts')
    expect(tomorrowText(0)).toBe('No reviews due tomorrow')
    expect(tomorrowText(1)).toBe('Tomorrow: 1 review')
    expect(tomorrowText(4, 1)).toBe('Tomorrow: 5 reviews · 1 left from today')
    expect(tomorrowText(0, 2)).toBe('Tomorrow: 2 left from today')
  })
})

describe('Check for more', () => {
  it('says so when nothing came', async () => {
    h.byDeck.A = []
    const session = await open()
    await session.checkAgain()
    expect(h.toasts).toEqual(['Nothing new yet'])
    h.offline = true
    await session.checkAgain()
    expect(h.toasts.at(-1)).toBe('Offline — try again when connected')
    h.offline = false
    h.byDeck.A = [item('n', 'A')]
    await session.checkAgain()
    expect(h.toasts.length).toBe(2)
    expect(session.current?.card.id).toBe('cd_n')
  })
})
