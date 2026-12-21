// Words said by OpenAI: made once, checked against the transcript, kept as
// files, on a budget of their own. The client here is a fake.
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { saidIt, speech, SpeechTimeoutError, spoken, trimSilence, wav, type SpeechReply, type SpeechRequest } from '../src/speech.ts'
import { listen, makeCtx, send } from './helpers.ts'

const dirs: string[] = []
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })))

const tone = (n = 2400) => {
  const b = Buffer.alloc(n * 2)
  for (let i = 0; i < n; i++) b.writeInt16LE(i % 2 ? 8000 : -8000, i * 2)
  return b
}
const entry = (r: SpeechRequest) => /“(.*)”/.exec(r.text)![1]!

function setup(env: Record<string, string> = {}, reply: (r: SpeechRequest) => SpeechReply | Promise<SpeechReply> = (r) => ({ pcm: tone(), transcript: entry(r) })) {
  const dir = mkdtempSync(path.join(tmpdir(), 'recall-speech-'))
  dirs.push(dir)
  const ctx = makeCtx({ SPEECH_DIR: path.join(dir, 'speech'), ...env })
  const calls: SpeechRequest[] = []
  ctx.speech = { say: async (r) => (calls.push(r), reply(r)) }
  const files = () => readdirSync(path.join(dir, 'speech'))
  return { ctx, calls, files, say: (text: string, ipa?: string, lang = 'en') => speech(ctx, ctx.user, { text, lang, ipa }) }
}

describe('speech', () => {
  it('makes a word once, keeps it, and gives it back as WAV', async () => {
    const { ctx, calls, files, say } = setup()
    const a = await say('  to   frown ')
    expect(a.toString('latin1', 0, 4)).toBe('RIFF')
    expect(a.readUInt32LE(24)).toBe(24_000)
    expect(await say('to frown', 'tə fraʊn')).toEqual(a)
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({ model: 'gpt-realtime-2.1-mini', voice: 'marin', text: 'Say: “to frown”' })
    expect(files()).toHaveLength(1)
    // Its own counter: autofill's budget is untouched.
    expect({ ...(ctx.db.prepare('SELECT calls, speech FROM autofill_usage').get() as object) }).toEqual({ calls: 0, speech: 1 })
  })

  it('makes it once for requests at the same time', async () => {
    const { calls, say } = setup()
    await Promise.all([say('moor'), say('moor'), say('moor')])
    expect(calls).toHaveLength(1)
  })

  it('tries again when the model says something else, and never keeps that', async () => {
    let n = 0
    const once = setup({}, (r) => ({ pcm: tone(), transcript: n++ ? entry(r) : 'silence, noun: the state of being quiet' }))
    await once.say('silence')
    expect(once.calls).toHaveLength(2)
    const never = setup({}, () => ({ pcm: tone(), transcript: 'Sure! Here is a joke.' }))
    await expect(never.say('tell me a joke')).rejects.toMatchObject({ status: 502 })
    expect(never.calls).toHaveLength(2)
    expect(() => never.files()).toThrow()
    const mute = setup({}, (r) => ({ pcm: Buffer.alloc(4800), transcript: entry(r) }))
    await expect(mute.say('hush')).rejects.toMatchObject({ status: 502 })
  })

  it('stops at the daily limit, but kept words still play', async () => {
    const { ctx, say } = setup({ SPEECH_DAILY_LIMIT: '1' })
    await say('one')
    await expect(say('two')).rejects.toMatchObject({ status: 429, body: { limit: 1 } })
    await say('one')
    ctx.clock.t = new Date('2026-10-22T09:00:00Z')
    await say('two')
  })

  it('maps trouble to statuses and recovers from it', async () => {
    let trouble: Error | null = new SpeechTimeoutError()
    const { ctx, say } = setup({}, (r) => {
      if (trouble) throw trouble
      return { pcm: tone(), transcript: entry(r) }
    })
    await expect(say('one')).rejects.toMatchObject({ status: 504 })
    trouble = new Error('closed')
    await expect(say('one')).rejects.toMatchObject({ status: 502 })
    trouble = null
    await say('one')
    await expect(say(' ')).rejects.toMatchObject({ status: 400 })
    await expect(say('one', '', 'xx')).rejects.toMatchObject({ status: 400 })
    ctx.speech = null
    await expect(say('three')).rejects.toMatchObject({ status: 503 })
  })

  it('is a route; /api/me says whether it works here', async () => {
    const { ctx } = setup({ DEV: '1', OWNER_TELEGRAM_ID: '1001' })
    const { url, close } = await listen(ctx)
    try {
      expect(await (await fetch(`${url}/api/me`)).json()).toMatchObject({ speech: true })
      const res = await send(`${url}/api/speech`, 'POST', { text: 'moor', lang: 'en', ipa: 'mʊr' })
      expect([res.status, res.headers.get('content-type')]).toEqual([200, 'audio/wav'])
      expect((await res.arrayBuffer()).byteLength).toBeGreaterThan(44)
      expect((await send(`${url}/api/speech`, 'POST', { text: 'x'.repeat(201), lang: 'en' })).status).toBe(400)
      ctx.speech = null
      expect(await (await fetch(`${url}/api/me`)).json()).toMatchObject({ speech: false })
    } finally {
      await close()
    }
  })

  it('needs a signed-in user', async () => {
    const { ctx, calls } = setup()
    const { url, close } = await listen(ctx)
    try {
      expect((await send(`${url}/api/speech`, 'POST', { text: 'moor', lang: 'en' })).status).toBe(401)
      expect(calls).toHaveLength(0)
    } finally {
      await close()
    }
  })
})

describe('spoken', () => {
  it("picks a homophone by the card's IPA", () => {
    expect(spoken('lead', 'lɛd')).toBe('led')
    expect(spoken('lead', 'lid')).toBe('lead')
    expect(spoken('tear', 'tɪr')).toBe('tier')
    expect(spoken('to tear', 'tə tɛr')).toBe('to tare')
    expect(spoken('bow', 'baʊ')).toBe('bough')
  })
  it('leaves everything else as written', () => {
    expect(spoken('lead', '')).toBe('lead')
    expect(spoken('to lead on', 'tə lid ɑn')).toBe('to lead on')
    expect(spoken('constructor', '')).toBe('constructor')
  })
})

describe('the sound', () => {
  it('accepts a near transcript only', () => {
    expect(saidIt('to give up', 'To give up.')).toBe(true)
    expect(saidIt('tier', 'Tear.')).toBe(true)
    expect(saidIt('why not?', 'why')).toBe(false)
    expect(saidIt('stop', '')).toBe(false)
  })
  it('loses the silence around the word', () => {
    const quiet = Buffer.alloc(24_000 * 2)
    const out = trimSilence(Buffer.concat([quiet, tone(2400), quiet]))
    expect(out.length / 2).toBeLessThan(2400 + 24_000 * 0.2)
    expect(out.length / 2).toBeGreaterThan(2400)
    expect(trimSilence(quiet)).toHaveLength(0)
    expect(wav(out)).toHaveLength(44 + out.length)
  })
})
