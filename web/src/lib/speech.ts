// The device's own voices (speechSynthesis): no network, works offline.
// Missing in some browsers (Android's WebView, so Telegram there). What the
// app says goes through lib/voice.ts, which falls back to this.

export type Voice = Pick<SpeechSynthesisVoice, 'lang' | 'localService' | 'default' | 'name'>

// Cards carry General American IPA, so English is said the same way.
const REGION: Record<string, string> = { en: 'en-US', ru: 'ru-RU', de: 'de-DE', fr: 'fr-FR', es: 'es-ES' }
export const speechLang = (lang: string) => REGION[lang] ?? lang

// Android writes en_US.
const norm = (l: string) => l.replace('_', '-').toLowerCase()

// macOS and iOS list joke voices (Bells, Zarvox…) and robotic ones (Eddy,
// Flo, Reed…) next to the real ones, and first.
const NOVELTY = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|eddy|flo|fred|good news|grandma|grandpa|jester|junior|kathy|organ|ralph|reed|rocko|sandy|shelley|superstar|trinoids|whisper|wobble|zarvox)\b/i

// The best voice for a language: the right region, a better-quality one,
// then one on the device (it works offline). None: null, the browser picks.
export function pickVoice<V extends Voice>(voices: readonly V[], lang: string): V | null {
  const want = norm(speechLang(lang))
  const base = want.split('-')[0]!
  const score = (v: V) =>
    (norm(v.lang) === want ? 16 : 0) + (NOVELTY.test(v.name) ? -8 : 0) + (/premium|enhanced/i.test(v.name) ? 4 : 0) + (v.localService ? 2 : 0) + (v.default ? 1 : 0)
  let best: V | null = null
  for (const v of voices) if (norm(v.lang).split('-')[0] === base && (!best || score(v) > score(best))) best = v
  return best
}

// A term as it is said: dictionary shorthand spelled out, brackets dropped.
export function speakable(term: string): string {
  return term
    .replace(/\b(sb|smb)\b\.?/gi, 'somebody')
    .replace(/\b(sth|smth)\b\.?/gi, 'something')
    .replace(/[()[\]]/g, '')
    .replace(/\s*\/\s*/g, ' or ')
    .replace(/\s+/g, ' ')
    .trim()
}

export const canSpeak = () => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined'

// Chrome fills its voice list only after it is first asked for.
if (canSpeak()) speechSynthesis.getVoices()

export function speak(term: string, lang: string) {
  const text = speakable(term)
  if (!text || !canSpeak()) return
  const u = new SpeechSynthesisUtterance(text)
  u.lang = speechLang(lang)
  const voice = pickVoice(speechSynthesis.getVoices(), lang)
  if (voice) u.voice = voice
  u.rate = 0.9
  stopSpeaking()
  speechSynthesis.speak(u)
}

export function stopSpeaking() {
  // Only when there is something to stop: Safari can swallow a speak() that
  // comes right after a needless cancel().
  if (canSpeak() && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel()
}

// "Say the word on reveal": per device, off until asked for — a phone that
// starts talking in public is worse than a tap.
const KEY = 'speakOnReveal'

export function loadSpeakOnReveal(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function saveSpeakOnReveal(on: boolean) {
  try {
    if (on) localStorage.setItem(KEY, '1')
    else localStorage.removeItem(KEY)
  } catch {
    // Storage unavailable; the setting stays off.
  }
}
