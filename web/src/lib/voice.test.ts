import { describe, expect, it, vi } from 'vitest'
import { memoryKV } from './idb.ts'
import { createVoice, KEEP, type VoiceDeps } from './voice.ts'

const sound = () => new Uint8Array([1, 2, 3]).buffer
const moor = { term: 'moor', lang: 'en', ipa: 'mʊr' }

function setup(over: Partial<VoiceDeps> = {}, patience?: number) {
  const log: string[] = []
  const deps: VoiceDeps = {
    remote: () => true,
    fetch: vi.fn(async (t: string) => (log.push(`fetch ${t}`), sound())),
    store: memoryKV(),
    play: async (_a, still) => (still() && log.push('play'), true),
    stopPlaying: () => {},
    device: { speak: (t) => void log.push(`device ${t}`), stop: () => {} },
    ...over,
  }
  return { log, deps, voice: createVoice(deps, patience) }
}

describe('voice', () => {
  it('plays the server voice and fetches a word once, then works offline', async () => {
    let online = true
    const { log, voice } = setup({ remote: () => online })
    await voice.say(moor)
    await voice.settled()
    online = false
    await voice.say(moor)
    expect(log).toEqual(['fetch moor', 'play', 'play'])
  })

  it("uses the device's voice offline, on an error, and when playing fails", async () => {
    for (const over of [{ remote: () => false }, { fetch: async () => Promise.reject(new Error('429')) }, { play: async () => false }] as Partial<VoiceDeps>[]) {
      const { log, voice } = setup(over)
      await voice.say(moor)
      expect(log.filter((l) => !l.startsWith('fetch'))).toEqual(['device moor'])
    }
  })

  it('does not wait for a slow sound, but keeps it for next time', async () => {
    let arrive = (_: ArrayBuffer) => {}
    const { log, voice } = setup({ fetch: () => new Promise((r) => (arrive = r)) }, 5)
    await voice.say(moor)
    expect(log).toEqual(['device moor'])
    arrive(sound())
    await new Promise((r) => setTimeout(r, 0))
    await voice.settled()
    await voice.say(moor)
    expect(log).toEqual(['device moor', 'play'])
  })

  it('says nothing for a card already left', async () => {
    let arrive = (_: ArrayBuffer) => {}
    const { log, voice } = setup({ fetch: () => new Promise((r) => (arrive = r)) })
    const said = voice.say(moor)
    await new Promise((r) => setTimeout(r, 0))
    voice.stop()
    arrive(sound())
    await said
    expect(log).toEqual([])
  })

  it('shares one request between preparing and saying', async () => {
    const { log, voice } = setup()
    voice.prepare(moor)
    await voice.say(moor)
    expect(log).toEqual(['fetch moor', 'play'])
  })

  it('keeps the latest words only', async () => {
    const store = memoryKV()
    const { voice } = setup({ store })
    for (let i = 0; i < KEEP + 3; i++) await voice.say({ term: `w${i}`, lang: 'en' })
    await voice.settled()
    expect(await store.get<string[]>('index')).toHaveLength(KEEP)
    expect(await store.get(JSON.stringify(['en', 'w0', '']))).toBeUndefined()
    expect(await store.get(JSON.stringify(['en', `w${KEEP + 2}`, '']))).toBeDefined()
  })
})
