// Built-in offline EN↔RU dictionary (`dictionary.json.gz` in DATA_DIR).
// Compact tuple format: [term, pos, translations, ipa, cefr, exText?, exRu?, note?],
// ordered most frequent first, plus irregular inflection mappings (`forms`).
import zlib from 'node:zlib'
import { CEFR_LEVELS, cleanIpa, LIMITS, normalizeTerm, PARTS_OF_SPEECH, SPLIT_OBJECT_WORDS, type Cefr, type CleanWord, type PartOfSpeech } from '@recall/core'
import { lemmaCandidates } from './lexicon.ts'

export type DictDraft = Omit<CleanWord, 'tags'>

export interface DictMatch {
  draft: DictDraft
  alternatives: DictDraft[]
  // True when the query matched this entry directly or as an inflected form ("went" → "to go").
  exact?: boolean
}

export interface Dictionary {
  size(): number
  // Exact or lemmatised English lookup; `hint` (POS or Russian gloss) steers the primary sense.
  lookup(term: string, hint?: string): DictMatch | null
  // Instant prefix & lemmatised lookup in English or Russian.
  search(query: string, limit?: number): DictMatch[]
}

const CYRILLIC = /[а-яё]/i
const SPLIT_PRONOUNS = new Set<string>(SPLIT_OBJECT_WORDS)
const VALID_POS = new Set<string>(PARTS_OF_SPEECH)
const VALID_CEFR = new Set<string>(CEFR_LEVELS)

const foldRu = (s: string) => s.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim()

function toEntry(row: unknown): DictDraft | null {
  if (!Array.isArray(row) || row.length < 3) return null
  const [rawTerm, rawPos, rawTrs, rawIpa, rawCefr, rawEx, rawExRu, rawNote] = row as unknown[]
  if (typeof rawTerm !== 'string' || typeof rawPos !== 'string' || !VALID_POS.has(rawPos) || !Array.isArray(rawTrs)) return null
  const term = rawTerm.trim()
  if (!term || term.length > LIMITS.term) return null
  const translations: string[] = []
  for (const t of rawTrs) {
    if (typeof t !== 'string') continue
    const s = t.trim()
    if (s && s.length <= LIMITS.translation && !translations.includes(s)) translations.push(s)
  }
  if (!translations.length) return null
  const exText = typeof rawEx === 'string' ? rawEx.trim() : ''
  const examples = exText && exText.length <= LIMITS.example
    ? [{ text: exText, translation: typeof rawExRu === 'string' && rawExRu.trim() ? rawExRu.trim() : null }]
    : []
  const note = typeof rawNote === 'string' && rawNote.trim() ? rawNote.trim().slice(0, LIMITS.note) : null
  return {
    term,
    pos: rawPos as PartOfSpeech,
    translations: translations.slice(0, LIMITS.translations),
    ipa: typeof rawIpa === 'string' ? cleanIpa(rawIpa) : null,
    examples,
    note,
    cefr: typeof rawCefr === 'string' && VALID_CEFR.has(rawCefr) ? (rawCefr as Cefr) : null,
  }
}

function cloneDraft(d: DictDraft): DictDraft {
  return {
    ...d,
    translations: [...d.translations],
    examples: d.examples.map((e) => ({ ...e })),
  }
}

function packMatch(senses: DictDraft[], preferVerb = false, hint?: string, exact = false): DictMatch | null {
  if (!senses.length) return null
  let ordered = senses
  const h = hint ? foldRu(hint) : ''
  if (h) {
    const idx = ordered.findIndex((s) =>
      s.pos.replace('_', ' ') === h ||
      s.translations.some((t) => foldRu(t).includes(h) || h.includes(foldRu(t))),
    )
    if (idx > 0) ordered = [ordered[idx]!, ...ordered.filter((_, i) => i !== idx)]
  } else if (preferVerb) {
    const idx = ordered.findIndex((s) => s.pos === 'verb' || s.pos === 'phrasal_verb')
    if (idx > 0) ordered = [ordered[idx]!, ...ordered.filter((_, i) => i !== idx)]
  }
  const [first, ...rest] = ordered
  return {
    draft: cloneDraft(first!),
    alternatives: rest.slice(0, 3).map(cloneDraft),
    ...(exact ? { exact: true } : {}),
  }
}

export function parseDictionary(input: Buffer | string): Dictionary {
  const text = typeof input === 'string'
    ? input
    : (input[0] === 0x1f && input[1] === 0x8b ? zlib.gunzipSync(input) : input).toString('utf8')
  const parsed = JSON.parse(text) as { entries?: unknown[]; forms?: Record<string, unknown> }
  const rawEntries = Array.isArray(parsed.entries) ? parsed.entries : []

  const byKey = new Map<string, DictDraft[]>()
  // Ordered unique keys (most frequent first, preserving file order).
  const keysInOrder: string[] = []
  // Russian word/phrase -> ordered unique English keys.
  const ruExact = new Map<string, string[]>()
  const ruWords = new Map<string, string[]>()
  let totalEntries = 0

  const addMapKey = (map: Map<string, string[]>, k: string, enKey: string) => {
    if (!k) return
    let list = map.get(k)
    if (!list) {
      list = []
      map.set(k, list)
    }
    if (!list.includes(enKey)) list.push(enKey)
  }

  for (const raw of rawEntries) {
    const d = toEntry(raw)
    if (!d) continue
    totalEntries++
    const key = normalizeTerm(d.term)
    if (!key) continue
    let group = byKey.get(key)
    if (!group) {
      group = []
      byKey.set(key, group)
      keysInOrder.push(key)
    }
    if (group.some((x) => x.pos === d.pos)) continue
    group.push(d)

    for (const tr of d.translations) {
      const cleaned = foldRu(tr.replace(/\([^)]*\)/g, ' '))
      if (!cleaned) continue
      addMapKey(ruExact, cleaned, key)
      for (const tok of cleaned.split(/[^а-яе-]+/).filter((w) => w.length >= 2)) {
        addMapKey(ruWords, tok, key)
      }
    }
  }

  const forms = new Map<string, string[]>()
  if (parsed.forms && typeof parsed.forms === 'object') {
    for (const [k, v] of Object.entries(parsed.forms)) {
      if (Array.isArray(v)) {
        const targets = v.filter((x): x is string => typeof x === 'string' && x.length > 0)
        if (targets.length) forms.set(k.toLowerCase(), targets)
      }
    }
  }

  const wordStems = (w: string): string[] => {
    const out: string[] = []
    const push = (s: string) => {
      if (s && !out.includes(s)) out.push(s)
    }
    for (const c of lemmaCandidates(w)) push(c)
    for (const irr of forms.get(w) ?? []) push(irr)
    return out
  }

  const candidateKeys = (rawTerm: string): string[] => {
    const cleaned = rawTerm
      .toLowerCase()
      .replace(/^[«"“'([{\s]+|[»"”')\]}.,!?;:…\s]+$/g, '')
      .replace(/’/g, "'")
      .replace(/\s+/g, ' ')
      .trim()
    const key = cleaned.replace(/^to\s+/, '')
    if (!key) return []
    const out: string[] = []
    const push = (k: string) => {
      if (byKey.has(k) && !out.includes(k)) out.push(k)
    }
    push(key)
    const parts = key.split(' ')
    if (parts.length === 1) {
      for (const lem of wordStems(parts[0]!)) push(lem)
    } else if (parts.length >= 2) {
      // Separable phrasal verb: "turn it off" -> "turn off", "ripped us off" -> "rip off"
      if (parts.length >= 3 && SPLIT_PRONOUNS.has(parts[1]!)) {
        for (const lem of wordStems(parts[0]!)) push([lem, ...parts.slice(2)].join(' '))
      }
      // Inflected head verb in a phrasal verb: "gave up" -> "give up"
      for (const lem of wordStems(parts[0]!)) {
        push([lem, ...parts.slice(1)].join(' '))
      }
    }
    return out
  }

  return {
    size: () => totalEntries,

    lookup(term: string, hint?: string): DictMatch | null {
      const preferVerb = /^\s*to\s+/i.test(term)
      const cands = candidateKeys(term)
      if (!cands.length) return null
      const primary = byKey.get(cands[0]!) ?? []
      // Include secondary lemma senses (e.g. "felt" -> "feel" if "felt" noun also exists) in alternatives.
      const extra: DictDraft[] = []
      for (const k of cands.slice(1)) {
        for (const s of byKey.get(k) ?? []) extra.push(s)
      }
      return packMatch([...primary, ...extra], preferVerb, hint, true)
    },

    search(query: string, limit = 8): DictMatch[] {
      const cap = Math.max(1, Math.min(limit, 25))
      const raw = query.replace(/\s+/g, ' ').trim()
      if (!raw) return []

      if (CYRILLIC.test(raw)) {
        const q = foldRu(raw)
        if (!q) return []
        const pickedKeys: string[] = []
        const addKey = (k: string) => {
          if (pickedKeys.length < cap && !pickedKeys.includes(k)) pickedKeys.push(k)
        }
        for (const k of ruExact.get(q) ?? []) addKey(k)
        if (pickedKeys.length < cap) {
          for (const k of ruWords.get(q) ?? []) addKey(k)
        }
        if (pickedKeys.length < cap && q.length >= 2) {
          for (const [ru, ks] of ruExact) {
            if (ru.startsWith(q)) for (const k of ks) addKey(k)
            if (pickedKeys.length >= cap) break
          }
        }
        if (pickedKeys.length < cap && q.length >= 3) {
          for (const [tok, ks] of ruWords) {
            if (tok.startsWith(q)) for (const k of ks) addKey(k)
            if (pickedKeys.length >= cap) break
          }
        }
        return pickedKeys
          .map((k) => packMatch(byKey.get(k) ?? [], false, raw))
          .filter((m): m is DictMatch => m !== null)
      }

      const preferVerb = /^\s*to\s+/i.test(raw)
      const qNorm = raw.toLowerCase().replace(/^to\s+/, '').replace(/’/g, "'").trim()
      if (!qNorm) return []

      const pickedKeys: string[] = []
      const addKey = (k: string) => {
        if (pickedKeys.length < cap && !pickedKeys.includes(k)) pickedKeys.push(k)
      }

      const exactKeys = new Set(candidateKeys(raw))
      for (const k of exactKeys) addKey(k)

      if (pickedKeys.length < cap && qNorm.length >= 2) {
        for (const k of keysInOrder) {
          if (k.startsWith(qNorm)) addKey(k)
          if (pickedKeys.length >= cap) break
        }
      }
      if (pickedKeys.length < cap && qNorm.length >= 3 && !qNorm.includes(' ')) {
        for (const k of keysInOrder) {
          if (k.includes(` ${qNorm}`)) addKey(k)
          if (pickedKeys.length >= cap) break
        }
      }

      return pickedKeys
        .map((k, idx) => packMatch(byKey.get(k) ?? [], idx === 0 && preferVerb, undefined, exactKeys.has(k)))
        .filter((m): m is DictMatch => m !== null)
    },
  }
}
