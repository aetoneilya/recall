import { describe, expect, it } from 'vitest'
import { DEFAULT_DATA_DIR } from '../src/config.ts'
import { parseDictionary } from '../src/dictionary.ts'
import { loadLexicon, makeLexicon, parseFrequencies, parseScale, parseVocabTest } from '../src/lexicon.ts'
import { addWord, callTool, FREQ, listen, makeCtx, SCALE, send, TEST_DATA } from './helpers.ts'

const FIXTURE = JSON.stringify({
  version: 1,
  entries: [
    ['to frown', 'verb', ['хмуриться', 'морщить лоб'], 'fraʊn', 'B2', 'She frowned at him.', 'Она нахмурилась.'],
    ['frown', 'noun', ['хмурый взгляд'], 'fraʊn', 'B2'],
    ['bank', 'noun', ['банк', 'берег (реки)'], 'bæŋk', 'A1', 'The bank closes at five.', 'Банк закрывается в пять.'],
    ['to bank', 'verb', ['держать счёт в банке'], 'bæŋk', 'B2'],
    ['to turn off', 'phrasal_verb', ['выключать', 'отбивать охоту'], 'tɝn ɔf', 'A2', 'Please turn off the light.', 'Выключи, пожалуйста, свет.'],
    ['to go', 'verb', ['идти', 'ехать'], 'ɡoʊ', 'A1', 'Where did he go?', 'Куда он пошёл?'],
    ['ubiquitous', 'adjective', ['вездесущий', 'повсеместный'], 'juˈbɪkwɪtəs', 'C1', 'Smartphones are ubiquitous.', 'Смартфоны повсюду.'],
  ],
  forms: {
    went: ['go'],
    gone: ['go'],
  },
})

function dictLexicon() {
  const f = parseFrequencies(FREQ)
  const t = parseVocabTest(TEST_DATA)
  const s = parseScale(SCALE)
  const d = parseDictionary(FIXTURE)
  return makeLexicon(() => f, () => t, () => s, () => d)
}

describe('offline dictionary', () => {
  it('resolves exact terms, regular and irregular inflections, separable phrasal verbs and sense hints', () => {
    const dict = parseDictionary(FIXTURE)
    expect(dict.size()).toBe(7)
    expect(dict.lookup('frowned')).toMatchObject({
      draft: { term: 'to frown', pos: 'verb', translations: ['хмуриться', 'морщить лоб'], ipa: 'fraʊn', cefr: 'B2' },
      alternatives: [{ term: 'frown', pos: 'noun', translations: ['хмурый взгляд'] }],
    })
    // Leading "to " prefers the verb over a higher-ranked noun.
    expect(dict.lookup('bank')?.draft).toMatchObject({ term: 'bank', pos: 'noun' })
    expect(dict.lookup('to bank')?.draft).toMatchObject({ term: 'to bank', pos: 'verb' })
    // Hint steers the primary sense.
    expect(dict.lookup('frown', 'noun')?.draft).toMatchObject({ term: 'frown', pos: 'noun' })
    // Irregular form from `forms`.
    expect(dict.lookup('went')?.draft).toMatchObject({ term: 'to go', pos: 'verb' })
    // Separable phrasal verb split by a pronoun.
    expect(dict.lookup('turned it off')?.draft).toMatchObject({ term: 'to turn off', pos: 'phrasal_verb' })
  })

  it('searches by English prefix and by Russian translation, distinguishing exact/inflected hits from prefixes', () => {
    const dict = parseDictionary(FIXTURE)
    expect(dict.search('went')[0]).toMatchObject({ draft: { term: 'to go' }, exact: true })
    expect(dict.search('ubiq').map((m) => [m.draft.term, !!m.exact])).toEqual([['ubiquitous', false]])
    expect(dict.search('off').map((m) => [m.draft.term, !!m.exact])).toEqual([['to turn off', false]])
    expect(dict.search('повсемест').map((m) => [m.draft.term, !!m.exact])).toEqual([['ubiquitous', false]])
    expect(dict.search('хмурый')[0]?.draft).toMatchObject({ term: 'frown', pos: 'noun' })
  })

  it('loads the bundled dictionary.json.gz with 30k+ entries', () => {
    const lex = loadLexicon(DEFAULT_DATA_DIR)
    const dict = lex.dictionary()
    expect(dict).not.toBeNull()
    expect(dict!.size()).toBeGreaterThan(30_000)
    expect(dict!.lookup('ubiquitous')?.draft).toMatchObject({ term: 'ubiquitous', pos: 'adjective', ipa: 'juˈbɪkwɪtəs' })
    expect(dict!.lookup('went')?.draft.term).toBe('to go')
    expect(dict!.lookup('abuse')?.alternatives.length).toBeGreaterThanOrEqual(1)
    expect(dict!.search('повсеместный')[0]?.draft.term).toBe('ubiquitous')
  })

  it('serves GET /api/dictionary, MCP lookup_dictionary, and autofill fallback without Claude', async () => {
    const ctx = makeCtx({ DEV: '1', OWNER_TELEGRAM_ID: '1001', MCP_TOKEN: 'mcp-tok' })
    ctx.lexicon = dictLexicon()
    ctx.autofill = null
    const existing = addWord(ctx, 'to frown', { pos: 'verb' })
    const s = await listen(ctx)
    try {
      const me = (await (await fetch(`${s.url}/api/me`)).json()) as { dictionary: boolean; grading: boolean }
      expect(me).toMatchObject({ dictionary: true, grading: false })

      const res = (await (await fetch(`${s.url}/api/dictionary?q=frown`)).json()) as any
      expect(res.available).toBe(true)
      expect(res.entries[0]).toMatchObject({
        draft: { term: 'to frown', pos: 'verb' },
        freqRank: 2500,
        duplicate: { id: existing.id },
        source: 'dictionary',
      })

      const mcpRes = await callTool(s.url, 'mcp-tok', 'lookup_dictionary', { query: 'повсеместный' })
      expect(mcpRes).toMatchObject({ available: true, entries: [expect.objectContaining({ draft: expect.objectContaining({ term: 'ubiquitous' }) })] })

      // Without Claude configured, autofill uses the dictionary for known English words and still 503s for unknown ones.
      const fill = await send(`${s.url}/api/words/autofill`, 'POST', { term: 'went', hint: '' })
      expect(fill.status).toBe(200)
      expect(await fill.json()).toMatchObject({ draft: { term: 'to go', pos: 'verb' }, source: 'dictionary' })

      const miss = await send(`${s.url}/api/words/autofill`, 'POST', { term: 'nonexistentxyzword' })
      expect(miss.status).toBe(503)
    } finally {
      await s.close()
    }
  })
})
