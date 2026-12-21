// The app's voice (lib/voice.ts) with the real server, storage and speakers.
import { api, status } from './app.svelte.ts'
import { openKV } from './idb.ts'
import { canSpeak, speak, stopSpeaking } from './speech.ts'
import { createVoice, type Say } from './voice.ts'

// Web Audio, not <audio>: once started inside a tap it may play later, when
// a sound has been fetched; iOS refuses that to an <audio> element.
let ctx: AudioContext | null = null
let source: AudioBufferSourceNode | null = null

function wake() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
  } catch {
    // No Web Audio: the device's voice.
  }
}

async function play(audio: ArrayBuffer, still: () => boolean): Promise<boolean> {
  if (!ctx) return false
  const buffer = await ctx.decodeAudioData(audio)
  // Never allowed to start (no tap yet): let the device try.
  if (ctx.state !== 'running') return false
  if (!still()) return true
  source = ctx.createBufferSource()
  source.buffer = buffer
  source.connect(ctx.destination)
  source.start()
  return true
}

const voice = createVoice({
  remote: () => status.me?.speech === true && status.online,
  fetch: (text, lang, ipa) => api.speech(text, lang, ipa),
  store: openKV('recall-speech'),
  play,
  stopPlaying: () => {
    source?.stop()
    source = null
  },
  device: { speak, stop: stopSpeaking },
})

// Whether there is any voice to offer. Reactive: read it in a $derived.
export const canSay = () => status.me?.speech === true || canSpeak()

// Called inside a tap or a key press, which is what lets it make a sound.
export function say(w: Say): void {
  wake()
  void voice.say(w)
}
export const prepareToSay = voice.prepare
export const stopSaying = voice.stop
