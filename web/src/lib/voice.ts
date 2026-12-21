// Says a word: the server's OpenAI voice when there is one, else the device's.
// Sounds are kept on the device, so a word heard once is instant and works
// offline. `createVoice` takes its surroundings, for the tests; lib/say.ts
// wires the real ones.
import type { KV } from './idb.ts'
import { speakable } from './speech.ts'

export interface Say {
  term: string
  lang: string
  ipa?: string | null
}

export interface VoiceDeps {
  // The server has a voice and can be reached.
  remote: () => boolean
  fetch: (text: string, lang: string, ipa: string | null) => Promise<ArrayBuffer>
  store: KV
  // Plays a sound; false when it can't be. `still` says whether it is wanted
  // once decoded.
  play: (audio: ArrayBuffer, still: () => boolean) => Promise<boolean>
  stopPlaying: () => void
  device: { speak: (term: string, lang: string) => void; stop: () => void }
}

// Waiting longer than this for a new sound, the device's voice says it; the
// sound is still kept for the next time.
export const PATIENCE_MS = 6000
// About 50 KB each.
export const KEEP = 400
const INDEX = 'index'

export function createVoice(deps: VoiceDeps, patience = PATIENCE_MS) {
  // The latest request; anything older is no longer wanted.
  let turn = 0
  const loading = new Map<string, Promise<ArrayBuffer>>()
  // Index updates run one after another, or two sounds would lose one.
  let saving = Promise.resolve()

  const keyOf = (w: Say) => JSON.stringify([w.lang, speakable(w.term), w.ipa ?? ''])

  async function keep(key: string, audio: ArrayBuffer) {
    await deps.store.set(key, audio)
    const old = (await deps.store.get<string[]>(INDEX)) ?? []
    const keys = [...old.filter((k) => k !== key), key]
    for (const k of keys.splice(0, Math.max(0, keys.length - KEEP))) await deps.store.del(k)
    await deps.store.set(INDEX, keys)
  }

  function load(w: Say): Promise<ArrayBuffer> {
    const key = keyOf(w)
    const running = loading.get(key)
    if (running) return running
    const p = (async () => {
      const kept = await deps.store.get<ArrayBuffer>(key)
      if (kept) return kept
      if (!deps.remote()) throw new Error('no voice here')
      const audio = await deps.fetch(speakable(w.term), w.lang, w.ipa ?? null)
      saving = saving.then(() => keep(key, audio)).catch(() => {})
      return audio
    })().finally(() => loading.delete(key))
    loading.set(key, p)
    return p
  }

  async function say(w: Say): Promise<void> {
    if (!speakable(w.term)) return
    stop()
    const mine = turn
    const still = () => mine === turn
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const audio = await Promise.race([load(w), new Promise<null>((r) => (timer = setTimeout(() => r(null), patience)))])
      // decodeAudioData empties the buffer it is given: play a copy.
      if (audio && still() && (await deps.play(audio.slice(0), still))) return
    } catch {
      // Offline, over the limit, no key: the device's voice.
    } finally {
      clearTimeout(timer)
    }
    if (still()) deps.device.speak(w.term, w.lang)
  }

  // Fetched ahead, so it plays the moment it is wanted.
  function prepare(w: Say): void {
    if (speakable(w.term) && deps.remote()) load(w).catch(() => {})
  }

  function stop(): void {
    turn++
    deps.stopPlaying()
    deps.device.stop()
  }

  return { say, prepare, stop, settled: () => saving }
}
