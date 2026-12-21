import { describe, expect, it } from 'vitest'
import { closeness, countLine, deckContents, deckTotal, elsewhere, emptyLibraryFilter, factLine, libraryChips, libraryFacets, libraryRows, type LibraryFilter } from './library.ts'
import type { CardSummary, FactItem, WordItem } from './types.ts'

const card = (p: Partial<CardSummary> = {}): CardSummary => ({
  id: 'cd', direction: 'forward', enabled: true, suspended: false, state: 'new', due: '', stability: 0, difficulty: 0, reps: 0, lapses: 0, lastReview: null, retrievability: null, ...p,
})
const word = (id: string, term: string, p: Partial<WordItem> = {}): WordItem => ({
  id, deckId: 'dk_en', deckName: 'English', term, pos: 'noun', translations: ['x'], ipa: null, examples: [], note: null, tags: [], freqRank: null, cefr: null,
  status: 'active', createdBy: 'user', createdAt: `2026-10-0${id.slice(-1)}T00:00:00Z`, updatedAt: '', cards: { forward: card(), reverse: card() }, ...p,
})
const fact = (id: string, front: string, p: Partial<FactItem> = {}): FactItem => ({
  id, deckId: 'dk_en', deckName: 'English', front, back: 'a', tags: [], status: 'active', createdBy: 'user', createdAt: `2026-10-0${id.slice(-1)}T00:00:00Z`, updatedAt: '', card: card(), ...p,
})

describe('the Cards list', () => {
  const words = [word('w1', 'to give up', { pos: 'phrasal_verb', tags: ['phrasal'], cefr: 'B1' }), word('w2', 'bone', { cards: { forward: card({ lapses: 3 }), reverse: null } }), word('w3', 'moor', { deckId: 'dk_other' })]
  const facts = [fact('f4', 'Prepositions of time', { tags: ['Grammar/Prepositions'], exercises: { active: 6, flagged: 0, needsReview: 0 } }), fact('f5', 'What is a deadlock?', { tags: ['phrasal'] }), fact('f6', 'Rejected one', { status: 'rejected' })]
  const ids = (f = {}) => libraryRows(words, facts, 'dk_en', { ...emptyLibraryFilter(), ...f }).map((r) => `${r.kind}:${r.id}`)

  it('mixes a deck\'s words, questions and rules, newest first', () => {
    expect(ids()).toEqual(['fact:f5', 'rule:f4', 'word:w2', 'word:w1'])
    expect(ids({ sort: 'alpha' })).toEqual(['word:w2', 'word:w1', 'rule:f4', 'fact:f5'])
    expect(ids({ sort: 'difficulty' })[0]).toBe('word:w2')
    expect(ids({ status: 'all' })).toContain('fact:f6')
  })

  it('filters by type, tag, search and word-only fields', () => {
    expect(ids({ type: 'rule' })).toEqual(['rule:f4'])
    expect(ids({ type: 'word' })).toEqual(['word:w2', 'word:w1'])
    expect(ids({ tags: ['phrasal'] })).toEqual(['fact:f5', 'word:w1'])
    // A parent tag takes what's under it.
    expect(ids({ tags: ['Grammar'] })).toEqual(['rule:f4'])
    expect(ids({ tags: ['Gram'] })).toEqual([])
    expect(ids({ q: 'deadlock' })).toEqual(['fact:f5'])
    expect(ids({ type: 'word', pos: 'phrasal_verb' })).toEqual(['word:w1'])
    expect(ids({ type: 'word', cefr: 'B1' })).toEqual(['word:w1'])
    // Word-only fields never exclude the other cards.
    expect(ids({ pos: 'phrasal_verb' })).toEqual(['fact:f5', 'rule:f4', 'word:w1'])
  })

  it('the header total follows the status picked, so Dropped is never "1 of" the active count', () => {
    expect(deckTotal(words, facts, 'dk_en', '')).toBe(4)
    expect(deckTotal(words, facts, 'dk_en', 'rejected')).toBe(1)
    expect(deckTotal(words, facts, 'dk_en', 'all')).toBe(5)
  })

  it('counts what a deck has for the chips', () => {
    expect(deckContents(words, facts, 'dk_en')).toEqual({ types: { word: 2, fact: 1, rule: 1 }, tags: [{ tag: 'phrasal', n: 2 }, { tag: 'Grammar/Prepositions', n: 1 }] })
  })
})

describe('searching', () => {
  it('knows the name itself from its beginning, a word in it, a part of it, and the rest', () => {
    const at = (q: string, ...names: string[]) => closeness(names, q)
    expect(at('frown', 'to frown', 'хмуриться')).toBe(0)
    expect(at('To  Frown ', 'to frown')).toBe(0)
    expect(at('хмуриться', 'to frown', 'хмуриться')).toBe(0)
    expect(at('to be', 'to be — быть')).toBe(1)
    expect(at('to be', 'to begin — начинать')).toBe(2)
    expect(at('up', 'to give up')).toBe(3)
    expect(at('lock', 'What is a dead-lock?')).toBe(3)
    expect(at('lock', 'What is a `deadlock`?')).toBe(4)
    expect(at('lock', 'What is the JMM?')).toBe(5)
    expect(at('елк', 'ёлка')).toBe(2)
    expect(at('', 'anything')).toBe(0)
  })

  const words = [
    word('w1', 'to go', { translations: ['идти'] }),
    word('w2', 'gown'),
    word('w3', 'mango'),
    word('w4', 'to forgo'),
    word('w5', 'to go off'),
    word('w6', 'exam', { examples: [{ text: 'How did it go?', translation: null }] }),
    word('w7', 'goal'),
  ]
  const search = (q: string, f: Partial<LibraryFilter> = {}) => libraryRows(words, [], 'dk_en', { ...emptyLibraryFilter(), q, ...f }).map((r) => r.id)

  it('puts the word itself first, newest first among equally close ones', () => {
    expect(search('go')).toEqual(['w1', 'w5', 'w7', 'w2', 'w4', 'w3', 'w6'])
    // Another order picked is that order.
    expect(search('go', { sort: 'alpha' })).toEqual(['w6', 'w4', 'w1', 'w5', 'w7', 'w2', 'w3'])
  })

  it('finds what the other decks have, under the type picked', () => {
    const decks = [{ id: 'dk_en', name: 'English' }, { id: 'dk_p', name: 'Programming' }, { id: 'dk_h', name: 'History' }]
    const facts = [fact('f1', 'What is a deadlock?', { deckId: 'dk_p' }), fact('f2', 'Lock striping?', { deckId: 'dk_p' }), fact('f3', 'Old lock', { deckId: 'dk_p', status: 'rejected' })]
    const found = (q: string, type: LibraryFilter['type'] = '') => elsewhere(words, facts, decks, 'dk_en', { q, type }).map((d) => [d.name, ...d.rows.map((r) => r.id)])
    expect(found('lock')).toEqual([['Programming', 'f2', 'f1']])
    expect(found('lock', 'word')).toEqual([])
    // One letter is in everything.
    expect(found('l')).toEqual([])
    // This deck's own matches are in its list, not here.
    expect(found('gown')).toEqual([])
  })
})

describe('the filter as chips', () => {
  const chips = (f: Partial<LibraryFilter>) => libraryChips({ ...emptyLibraryFilter(), ...f })

  it('names each pick once; the search, type and sort have their own controls', () => {
    expect(chips({ q: 'bone', type: 'word', sort: 'alpha' })).toEqual([])
    expect(chips({ state: 'fading', tags: ['Books/Dracula', 'claude'], pos: 'phrasal_verb', cefr: 'B2', status: 'rejected' }).map((c) => c.label)).toEqual([
      'Fading', 'Dracula', 'claude', 'Phrasal verbs', 'B2', 'Dropped',
    ])
  })

  it('taking a chip off leaves the other picks', () => {
    const f: LibraryFilter = { ...emptyLibraryFilter(), state: 'new', tags: ['Books/Dracula', 'claude'], status: 'all' }
    const without = (key: string) => ({ ...f, ...libraryChips(f).find((c) => c.key === key)!.without })
    expect(without('tag:claude')).toEqual({ ...f, tags: ['Books/Dracula'] })
    expect(without('state')).toEqual({ ...f, state: '' })
    // Off the Status chip = back to active cards, the default.
    expect(without('status')).toEqual({ ...f, status: '' })
  })
})

describe('the list\'s small print', () => {
  it('says what a card without a translation is: a rule by its exercises, both by their tags', () => {
    expect(factLine(fact('f1', 'Q', { tags: ['Grammar/Tenses', 'claude'], exercises: { active: 6, flagged: 0, needsReview: 0 } }))).toBe('Grammar · 6 exercises · Tenses')
    expect(factLine(fact('f1', 'Q', { tags: ['Concurrency'] }))).toBe('Concurrency')
    expect(factLine(fact('f1', 'Q'))).toBe('')
  })

  it('counts the cards, "of" the total only when some are filtered out', () => {
    expect(countLine(55, 55)).toBe('55 cards')
    expect(countLine(1, 1)).toBe('1 card')
    expect(countLine(12, 55)).toBe('12 of 55 cards')
    expect(countLine(0, 1)).toBe('0 of 1 card')
  })
})

describe('facets like the review filter', () => {
  const w = (id: string, p: Partial<WordItem>) => word(id, id, p)
  const words = [
    w('a', { pos: 'verb', cefr: 'B1', tags: ['Books/Wuthering Heights', 'claude'] }),
    w('b', { pos: 'verb', cefr: 'B2', tags: ['Books/Dracula'], cards: { forward: card({ state: 'review', retrievability: 0.95 }), reverse: card() } }),
    w('c', { pos: 'noun', cefr: 'B2', tags: ['Books/Dracula', 'Books/Wuthering Heights'] }),
    w('d', { pos: 'adverb', cefr: 'C1', tags: ['claude'] }),
  ]
  const facts = [fact('f1', 'What is a deadlock?', { tags: ['Books/Dracula'] })]
  const facets = (f: Partial<LibraryFilter>) => libraryFacets(words, facts, 'dk_en', { ...emptyLibraryFilter(), ...f })
  const rows = (f: Partial<LibraryFilter>) => libraryRows(words, facts, 'dk_en', { ...emptyLibraryFilter(), ...f }).map((r) => r.id)

  it('keeps the rest of a picked facet on offer, counted under the other picks', () => {
    // The owner's example: with "verb" picked, "noun" is still offered with
    // its count under the tag; "adverb" is hidden, no adverb has the tag.
    expect(facets({ type: 'word', pos: 'verb', tags: ['Books'] }).pos).toEqual([{ value: 'verb', n: 2 }, { value: 'noun', n: 1 }])
    expect(facets({ type: 'word', pos: 'verb' }).pos).toEqual([{ value: 'verb', n: 2 }, { value: 'adverb', n: 1 }, { value: 'noun', n: 1 }])
    // The other facets count under the whole selection.
    expect(facets({ type: 'word', pos: 'verb' }).cefr).toEqual([{ value: 'B1', n: 1 }, { value: 'B2', n: 1 }])
    // The type chips: each counted under the other picks.
    expect(facets({ type: 'rule', tags: ['Books/Dracula'] }).types).toEqual({ word: 2, fact: 1, rule: 0 })
    expect(facets({ cefr: 'B2' }).cefr).toEqual([{ value: 'B2', n: 2 }, { value: 'B1', n: 1 }, { value: 'C1', n: 1 }])
    // State is single-valued too: the other states stay, under the other picks.
    expect(facets({ state: 'known' }).states).toEqual([{ value: 'new', n: 5 }, { value: 'known', n: 1 }])
    expect(rows({ state: 'known' })).toEqual(['b'])
  })

  it('ANDs tags: two tags = cards with both; a parent counts each card once; tags at 0 are hidden', () => {
    expect(rows({ tags: ['Books/Dracula', 'Books/Wuthering Heights'] })).toEqual(['c'])
    expect(facets({}).tags.find((t) => t.value === 'Books')).toEqual({ value: 'Books', n: 4 })
    expect(facets({ type: 'word', tags: ['Books/Dracula'] }).tags).toEqual([
      { value: 'Books', n: 2 }, { value: 'Books/Dracula', n: 2 }, { value: 'Books/Wuthering Heights', n: 1 },
    ])
  })

  it('keeps a picked option at 0', () => {
    const f = facets({ type: 'word', pos: 'verb', tags: ['claude', 'Books/Dracula'] })
    expect(f.pos).toEqual([{ value: 'verb', n: 0 }])
    expect(f.tags).toEqual([{ value: 'Books/Dracula', n: 0 }, { value: 'claude', n: 0 }])
    expect(facets({ state: 'suspended' }).states.find((s) => s.value === 'suspended')).toEqual({ value: 'suspended', n: 0 })
  })
})
