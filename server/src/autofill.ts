// ✨ Autofill: OpenAI (Responses API) drafts a word (translations, IPA,
// examples, CEFR, a usage note) from a bare term. Strict structured outputs
// guarantee the JSON shape; responses are sent with store: false.
import { CEFR_LEVELS, cleanWord, LIMITS, PARTS_OF_SPEECH, type CleanWord, type Deck, type Example, type Word } from '@recall/core'
import type { AppContext } from './context.ts'
import type { Db } from './db.ts'
import { lexiconOf } from './lexicon.ts'
import { findDuplicate, HttpError, LANGUAGE_NAMES } from './repo.ts'
import { studyDay } from './study.ts'
import { userDayOptions, type User } from './users.ts'

export const OPENAI_RESPONSES_URL = 'https://api.openai.com/v1/responses'
export const DEFAULT_OPENAI_MODEL = 'gpt-5.4-mini'
const MAX_TOKENS = 8000
const TIMEOUT_MS = 30_000

export type InputContent =
  | { type: 'input_text'; text: string }
  | { type: 'input_image'; detail: 'high' | 'low' | 'auto'; image_url: string }

export interface ResponsesRequest {
  model: string
  instructions: string
  input: { role: 'user'; content: InputContent[] }[]
  max_output_tokens: number
  reasoning: { effort: 'low' | 'medium' | 'high' }
  store: false
  service_tier: 'default'
  text: {
    format: {
      type: 'json_schema'
      name: string
      strict: true
      schema: Record<string, unknown>
    }
  }
}

export interface ResponsesReply {
  model?: string
  status: string
  incomplete_details?: { reason?: string } | null
  output?: {
    type: string
    content?: { type: string; text?: string; refusal?: string }[]
  }[]
  usage?: {
    input_tokens?: number
    output_tokens?: number
  }
}

export class AutofillTimeoutError extends Error {
  constructor(message = 'OpenAI request timed out') {
    super(message)
  }
}

export class AutofillHttpError extends Error {
  status: number
  constructor(status: number, message = `OpenAI HTTP ${status}`) {
    super(message)
    this.status = status
  }
}

// The OpenAI Responses transport; tests pass a fake.
export interface AutofillClient {
  respond(body: ResponsesRequest): Promise<ResponsesReply>
}

export function makeOpenAIClient(apiKey: string, timeoutMs = TIMEOUT_MS): AutofillClient {
  return {
    async respond(body) {
      let res: Response
      try {
        // Deliberately ignore OPENAI_BASE_URL: send the personal key only to the official API, no redirects.
        res = await fetch(OPENAI_RESPONSES_URL, {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(timeoutMs),
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        })
      } catch (e) {
        const name = (e as { name?: string })?.name
        if (name === 'TimeoutError' || name === 'AbortError') throw new AutofillTimeoutError()
        throw e
      }
      if (!res.ok) {
        await res.arrayBuffer().catch(() => {})
        throw new AutofillHttpError(res.status)
      }
      return (await res.json()) as ResponsesReply
    },
  }
}

export function autofillClient(ctx: AppContext): AutofillClient | null {
  if (ctx.autofill === undefined) {
    ctx.autofill = ctx.cfg.openaiApiKey ? makeOpenAIClient(ctx.cfg.openaiApiKey) : null
  }
  return ctx.autofill
}

const nullable = (schema: object) => ({ anyOf: [schema, { type: 'null' }] })

const SENSE = {
  type: 'object',
  additionalProperties: false,
  required: ['term', 'pos', 'translations', 'ipa', 'examples', 'note', 'cefr'],
  properties: {
    term: { type: 'string', description: 'Dictionary base form; verbs with "to" ("to frown"), phrasal verbs and idioms as a whole.' },
    pos: { type: 'string', enum: [...PARTS_OF_SPEECH] },
    translations: {
      type: 'array',
      items: { type: 'string' },
      description: 'Natural translations, most common first; 1-5. Shown on the front of reverse cards: never include target-language words, pronunciation, stress, or collocations — put those in note.',
    },
    ipa: nullable({ type: 'string', description: 'General American IPA without slashes.' }),
    examples: {
      type: 'array',
      description: '1-2 natural example sentences.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['text', 'translation'],
        properties: { text: { type: 'string' }, translation: nullable({ type: 'string' }) },
      },
    },
    note: nullable({ type: 'string', description: 'Short usage note in the native language: register, collocations, pitfalls.' }),
    cefr: nullable({ type: 'string', enum: [...CEFR_LEVELS] }),
  },
}

export const AUTOFILL_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['draft', 'alternatives'],
  properties: {
    draft: SENSE,
    alternatives: { type: 'array', items: SENSE, description: 'Other common senses or parts of speech of the same term; empty if unambiguous.' },
  },
}

export function systemPrompt(deck: Pick<Deck, 'targetLang' | 'nativeLang'>): string {
  const t = deck.targetLang ?? 'en'
  const n = deck.nativeLang ?? 'ru'
  const target = LANGUAGE_NAMES[t] ?? t
  const native = LANGUAGE_NAMES[n] ?? n
  return `You are a bilingual ${target}–${native} lexicographer filling in a learner's vocabulary card.
Given a ${target} term (and maybe a hint about the intended sense), return:
- term: the dictionary base form (verbs as "to …"; keep phrasal verbs and idioms whole; fix obvious typos);
- pos: its part of speech;
- translations: natural ${native} equivalents a native speaker would use, most frequent first, 1–5, no explanations (shown on the front of ${native}→${target} cards, so never include ${target} words, pronunciation, stress, or collocations here — put those in note);
- ipa: General American pronunciation in IPA, without slashes (pick General American consistently, never British);
- examples: 1–2 natural, everyday ${target} sentences using the term, each with a ${native} translation;
- note: a concise usage note in ${native} (register, typical collocations, false friends) or null;
- cefr: your CEFR estimate (A1–C2) or null for idioms you can't place.
Put the most common sense in draft. If the term has other common senses or parts of speech, give each in alternatives (at most 3); otherwise alternatives is empty. Use the hint to choose the draft sense.
If a context sentence is given, the term is used in it: the draft is the sense it has there, and the sentence is the draft's first example, verbatim, with its translation.`
}

export type Draft = Omit<CleanWord, 'tags'>

const sameText = (a: string, b: string) => a.replace(/\s+/g, ' ').trim().toLowerCase() === b.replace(/\s+/g, ' ').trim().toLowerCase()

// The sentence the word was met in goes first (kept with the model's translation
// when it used the sentence verbatim), the others after it, at most 5.
export function withFirstExample(examples: Example[], sentence: string): Example[] {
  const text = sentence.replace(/\s+/g, ' ').trim()
  if (!text || text.length > LIMITS.example) return examples
  const own = examples.find((e) => sameText(e.text, text))
  return [own ?? { text, translation: null }, ...examples.filter((e) => e !== own)].slice(0, LIMITS.examples)
}

function toDraft(raw: unknown): Draft | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const cefr = typeof r.cefr === 'string' && (CEFR_LEVELS as readonly string[]).includes(r.cefr) ? r.cefr : null
  const examples = Array.isArray(r.examples) ? r.examples.slice(0, 5) : []
  const c = cleanWord({
    term: String(r.term ?? ''),
    pos: (PARTS_OF_SPEECH as readonly string[]).includes(String(r.pos)) ? (r.pos as Draft['pos']) : 'other',
    translations: Array.isArray(r.translations) ? r.translations.map(String).slice(0, 10) : [],
    ipa: typeof r.ipa === 'string' ? r.ipa : null,
    examples: examples.map((e: unknown) => ({ text: String((e as { text?: unknown })?.text ?? ''), translation: (e as { translation?: string | null })?.translation ?? null })),
    note: typeof r.note === 'string' ? r.note : null,
    cefr: cefr as Draft['cefr'],
  })
  if ('error' in c) return null
  const { tags: _t, ...draft } = c.word
  return draft
}

export interface AutofillResult {
  draft: Draft
  alternatives: Draft[]
  freqRank: number | null
  // The deck already has this term (same normalised term and part of speech).
  duplicate: Word | null
  source?: 'openai' | 'dictionary'
  // Dictionary search: true when the query matched the term or an inflected form directly.
  exact?: boolean
}

function usageToday(db: Db, userId: string, day: string): number {
  return (db.prepare('SELECT calls FROM autofill_usage WHERE user_id = ? AND day = ?').get(userId, day) as { calls: number } | undefined)?.calls ?? 0
}

export interface StructuredCall {
  // For the log line and JSON schema name: "autofill", "extract", "grade", "exercises".
  label: string
  detail: string
  system: string
  content: string | InputContent[]
  schema: Record<string, unknown>
  // The 422 message when the model declines; default autofill's.
  refusal?: string
}

// One structured-output call on the user's daily budget: 503 without a
// client, 429 over the limit (checked and counted before the call, failures
// count too), 422 on a refusal, 504 / 502 on API trouble. Returns the parsed JSON.
export async function structuredCall(ctx: AppContext, user: User, call: StructuredCall): Promise<unknown> {
  const client = autofillClient(ctx)
  if (!client) throw new HttpError(503, 'autofill is not configured')
  const { db, cfg } = ctx
  const day = studyDay(ctx.now(), userDayOptions(cfg, user)).key
  const limit = cfg.autofillDailyLimit
  if (usageToday(db, user.id, day) >= limit) throw new HttpError(429, `daily autofill limit reached (${limit})`, { limit })
  // Count the attempt up front: failures cost tokens too.
  db.prepare(`INSERT INTO autofill_usage(user_id, day, calls) VALUES (?, ?, 1)
    ON CONFLICT(user_id, day) DO UPDATE SET calls = calls + 1`).run(user.id, day)

  const content: InputContent[] = typeof call.content === 'string'
    ? [{ type: 'input_text', text: call.content }]
    : call.content

  let reply: ResponsesReply
  try {
    reply = await client.respond({
      model: cfg.openaiModel,
      instructions: call.system,
      input: [{ role: 'user', content }],
      max_output_tokens: MAX_TOKENS,
      reasoning: { effort: 'low' },
      store: false,
      service_tier: 'default',
      text: {
        format: {
          type: 'json_schema',
          name: call.label,
          strict: true,
          schema: call.schema,
        },
      },
    })
  } catch (e) {
    if (e instanceof AutofillTimeoutError) throw new HttpError(504, 'autofill timed out, try again')
    if (e instanceof AutofillHttpError) {
      if (e.status === 429) throw new HttpError(503, 'autofill is busy, try again in a minute')
      console.error(`autofill: OpenAI HTTP ${e.status}`)
      throw new HttpError(502, 'autofill failed')
    }
    throw e
  }

  const u = reply.usage ?? {}
  db.prepare('UPDATE autofill_usage SET input_tokens = input_tokens + ?, output_tokens = output_tokens + ? WHERE user_id = ? AND day = ?')
    .run(u.input_tokens ?? 0, u.output_tokens ?? 0, user.id, day)
  console.log(`${call.label} user=${user.id} ${call.detail} model=${reply.model ?? cfg.openaiModel} status=${reply.status} in=${u.input_tokens ?? 0} out=${u.output_tokens ?? 0}`)

  const texts: string[] = []
  for (const out of reply.output ?? []) {
    if (out.type !== 'message') continue
    for (const block of out.content ?? []) {
      if (block.type === 'refusal') {
        throw new HttpError(422, call.refusal ?? 'ChatGPT declined to fill in this term', { category: block.refusal ?? 'refusal' })
      }
      if (block.type === 'output_text' && typeof block.text === 'string') {
        texts.push(block.text)
      }
    }
  }

  if (reply.status === 'incomplete') {
    const reason = reply.incomplete_details?.reason
    if (reason === 'content_filter') {
      throw new HttpError(422, call.refusal ?? 'ChatGPT declined to fill in this term', { category: 'content_filter' })
    }
    throw new HttpError(502, 'autofill answer was cut off, try again')
  }
  if (reply.status !== 'completed') throw new HttpError(502, 'autofill failed')

  const text = texts.join('')
  try {
    return JSON.parse(text)
  } catch {
    throw new HttpError(502, 'autofill returned malformed JSON')
  }
}

export interface AutofillInput {
  term: string
  hint?: string
  // A sentence the term was met in: picks the sense and becomes the first example.
  context?: string
}

const isEnRu = (deck: Pick<Deck, 'targetLang' | 'nativeLang'>) => (deck.targetLang ?? 'en') === 'en' && (deck.nativeLang ?? 'ru') === 'ru'

// Instant lookup from the bundled EN↔RU dictionary, shaped like autofill's answer.
export function dictionaryAutofill(ctx: AppContext, user: User, deck: Deck, input: AutofillInput): AutofillResult | null {
  if (!isEnRu(deck)) return null
  const lex = lexiconOf(ctx)
  const dict = lex.dictionary()
  if (!dict) return null
  const hit = dict.lookup(input.term, input.hint)
  if (!hit) return null
  const context = input.context?.replace(/\s+/g, ' ').trim().slice(0, 500)
  const draft = { ...hit.draft, examples: context ? withFirstExample(hit.draft.examples, context) : hit.draft.examples }
  return {
    draft,
    alternatives: hit.alternatives,
    freqRank: lex.rank(draft.term),
    duplicate: findDuplicate(ctx.db, user.id, deck.id, draft.term, draft.pos),
    source: 'dictionary',
    exact: true,
  }
}

export function dictionarySearch(ctx: AppContext, user: User, deck: Deck, query: string, limit = 8): { available: boolean; entries: AutofillResult[] } {
  if (!isEnRu(deck)) return { available: false, entries: [] }
  const lex = lexiconOf(ctx)
  const dict = lex.dictionary()
  if (!dict) return { available: false, entries: [] }
  const q = query.replace(/\s+/g, ' ').trim()
  if (!q) return { available: true, entries: [] }
  const entries = dict.search(q, limit).map((m) => ({
    draft: m.draft,
    alternatives: m.alternatives,
    freqRank: lex.rank(m.draft.term),
    duplicate: findDuplicate(ctx.db, user.id, deck.id, m.draft.term, m.draft.pos),
    source: 'dictionary' as const,
    ...(m.exact ? { exact: true } : {}),
  }))
  return { available: true, entries }
}

export async function autofill(ctx: AppContext, user: User, deck: Deck, input: AutofillInput): Promise<AutofillResult> {
  const term = input.term.replace(/\s+/g, ' ').trim()
  if (!term) throw new HttpError(400, 'term is empty')
  if (term.length > 200) throw new HttpError(400, 'term is longer than 200 characters')
  const hint = input.hint?.trim().slice(0, 300)
  const context = input.context?.replace(/\s+/g, ' ').trim().slice(0, 500)
  if (!autofillClient(ctx)) {
    const local = dictionaryAutofill(ctx, user, deck, { term, hint, context })
    if (local) return local
    throw new HttpError(503, 'autofill is not configured')
  }
  const { db } = ctx
  const lines = [`Term: ${term}`, ...(hint ? [`Hint: ${hint}`] : []), ...(context ? [`Context: ${context}`] : [])]
  let parsed: { draft?: unknown; alternatives?: unknown } | null
  try {
    parsed = (await structuredCall(ctx, user, {
      label: 'autofill',
      detail: `term=${JSON.stringify(term)}`,
      system: systemPrompt(deck),
      content: lines.join('\n'),
      schema: AUTOFILL_SCHEMA,
    })) as { draft?: unknown; alternatives?: unknown } | null
  } catch (e) {
    // When OpenAI is over the daily limit or unreachable, fall back to the offline dictionary if it knows the word.
    if (e instanceof HttpError && [429, 502, 503, 504].includes(e.status)) {
      const local = dictionaryAutofill(ctx, user, deck, { term, hint, context })
      if (local) return local
    }
    throw e
  }
  if (!parsed || typeof parsed !== 'object') throw new HttpError(502, 'autofill returned an incomplete word')
  const draft = toDraft(parsed.draft)
  if (!draft) throw new HttpError(502, 'autofill returned an incomplete word')
  const alternatives = (Array.isArray(parsed.alternatives) ? parsed.alternatives : [])
    .map(toDraft)
    .filter((d): d is Draft => d !== null && !(d.term === draft.term && d.pos === draft.pos))
    .slice(0, 3)
  if (context) draft.examples = withFirstExample(draft.examples, context)
  const lex = lexiconOf(ctx)
  return {
    draft,
    alternatives,
    freqRank: lex.rank(draft.term),
    duplicate: findDuplicate(db, user.id, deck.id, draft.term, draft.pos),
  }
}
