import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadSpeakOnReveal, pickVoice, saveSpeakOnReveal, speak, speakable, type Voice } from './speech.ts'

const voice = (name: string, lang: string, more: Partial<Voice> = {}): Voice => ({ name, lang, localService: true, default: false, ...more })

afterEach(() => vi.unstubAllGlobals())

describe('pickVoice', () => {
  it('prefers American English over other English, whatever the order', () => {
    const gb = voice('Daniel', 'en-GB', { default: true })
    const us = voice('Samantha', 'en-US')
    expect(pickVoice([gb, us], 'en')).toBe(us)
    expect(pickVoice([us, gb], 'en')).toBe(us)
  })
  it('takes another region when that is all there is, and never another language', () => {
    const gb = voice('Daniel', 'en-GB')
    expect(pickVoice([voice('Milena', 'ru-RU', { default: true }), gb], 'en')).toBe(gb)
    expect(pickVoice([voice('Milena', 'ru-RU')], 'en')).toBeNull()
    expect(pickVoice([], 'en')).toBeNull()
  })
  it('passes over joke and robotic voices and takes an enhanced one', () => {
    const plain = voice('Samantha', 'en-US')
    const better = voice('Ava (Enhanced)', 'en-US')
    expect(pickVoice([voice('Albert', 'en-US', { default: true }), plain], 'en')).toBe(plain)
    expect(pickVoice([voice('Eddy (English (United States))', 'en-US'), plain], 'en')).toBe(plain)
    expect(pickVoice([plain, better], 'en')).toBe(better)
  })
  it('prefers a voice on the device, which works offline', () => {
    const local = voice('Samantha', 'en-US')
    expect(pickVoice([voice('Google US English', 'en-US', { localService: false }), local], 'en')).toBe(local)
  })
  it("reads Android's en_US", () => {
    const us = voice('English United States', 'en_US')
    expect(pickVoice([voice('English UK', 'en_GB'), us], 'en')).toBe(us)
  })
})

describe('speakable', () => {
  it('spells out dictionary shorthand', () => {
    expect(speakable('to talk sb into sth')).toBe('to talk somebody into something')
    expect(speakable('to look (sth) up')).toBe('to look something up')
    expect(speakable('sb/sth')).toBe('somebody or something')
  })
  it('leaves ordinary terms alone', () => {
    expect(speakable('a chicken-and-egg situation')).toBe('a chicken-and-egg situation')
  })
})

describe('speak', () => {
  it('does nothing where the browser has no speech', () => {
    expect(() => speak('frown', 'en')).not.toThrow()
  })
  it('replaces what is being said', () => {
    const calls: string[] = []
    vi.stubGlobal('SpeechSynthesisUtterance', class { text: string; lang = ''; constructor(t: string) { this.text = t } })
    vi.stubGlobal('speechSynthesis', { speaking: true, pending: false, getVoices: () => [], cancel: () => calls.push('cancel'), speak: (u: { text: string; lang: string }) => calls.push(`${u.lang} ${u.text}`) })
    speak('to frown', 'en')
    expect(calls).toEqual(['cancel', 'en-US to frown'])
  })
})

describe('the reveal setting', () => {
  it('is off until turned on, and is remembered', () => {
    const m = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v), removeItem: (k: string) => m.delete(k) })
    expect(loadSpeakOnReveal()).toBe(false)
    saveSpeakOnReveal(true)
    expect(loadSpeakOnReveal()).toBe(true)
    saveSpeakOnReveal(false)
    expect(loadSpeakOnReveal()).toBe(false)
  })
})
