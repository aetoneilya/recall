<script lang="ts">
  import { dedupeKey, posLabel, tagMatches, type CardType, type Direction } from '@recall/core'
  import { onMount } from 'svelte'
  import DeckSwitcher from '../components/DeckSwitcher.svelte'
  import FilterChips from '../components/FilterChips.svelte'
  import Icon from '../components/Icon.svelte'
  import LibraryFilterSheet from '../components/LibraryFilterSheet.svelte'
  import SearchBox from '../components/SearchBox.svelte'
  import StateMark from '../components/StateMark.svelte'
  import { openAdd } from '../lib/add.ts'
  import { api, status } from '../lib/app.svelte.ts'
  import { hasDeckLanguages, isEnRuDeck } from '../lib/decks.ts'
  import { facts } from '../lib/facts.svelte.ts'
  import { countLine, deckContents, deckTotal, elsewhere, factLine, libraryChips, libraryFacets, libraryRows, type LibrarySort, type Row } from '../lib/library.ts'
  import { renderInline } from '../lib/markdown.ts'
  import { session } from '../lib/review.svelte.ts'
  import { TYPE_NAMES } from '../lib/reviewFilter.ts'
  import { navigate } from '../lib/router.svelte.ts'
  import { haptic } from '../lib/telegram.ts'
  import { errorText, showToast } from '../lib/toast.svelte.ts'
  import type { AutofillResult, WordItem } from '../lib/types.ts'
  import { dirState, STATE_NAMES } from '../lib/wordFilter.ts'
  import { wordsView } from '../lib/wordsView.svelte.ts'
  import { words } from '../lib/words.svelte.ts'

  // The Cards tab: one deck's cards of every type — words, questions,
  // grammar rules — cached on the device, searched and filtered as you type.
  // The deck is the one under review (the same switcher).
  const f = wordsView.filter

  onMount(() => {
    void words.ensure()
    void facts.ensure()
    requestAnimationFrame(() => wordsView.scroller?.scrollTo({ top: wordsView.scrollTop }))
  })
  // Offline adds that just synced, approvals elsewhere.
  $effect(() => {
    void status.wordsVersion
    void words.ensure()
  })
  $effect(() => {
    void status.factsVersion
    void facts.ensure()
  })

  const deckList = $derived(Object.values(session.decks))
  const deckId = $derived(session.deckId || deckList[0]?.id || '')
  const deck = $derived(session.decks[deckId])
  const loaded = $derived(!!words.all && !!facts.all)
  const rows = $derived(loaded ? libraryRows(words.all!, facts.all!, deckId, f) : null)
  const contents = $derived(deckContents(words.all ?? [], facts.all ?? [], deckId))
  const total = $derived(loaded ? deckTotal(words.all!, facts.all!, deckId, f.status) : 0)
  const presentTypes = $derived((['word', 'fact', 'rule'] as CardType[]).filter((t) => contents.types[t] > 0))
  // Switcher: what each deck holds.
  const choices = $derived(
    deckList.map((d) => ({
      id: d.id,
      name: d.name,
      n: (words.all ?? []).filter((w) => w.deckId === d.id && w.status !== 'rejected').length + (facts.all ?? []).filter((x) => x.deckId === d.id && x.status !== 'rejected').length,
    })),
  )

  let shown = $state(Math.max(80, Math.ceil(wordsView.scrollTop / 60) + 40))
  let first = true
  $effect(() => {
    void [f.q, f.type, f.tags, f.status, f.pos, f.cefr, f.state, f.sort, deckId]
    if (first) first = false
    else {
      shown = 80
      wordsView.scroller?.scrollTo({ top: 0 })
    }
  })
  // A tag or type the new deck doesn't have is dropped on a switch.
  $effect(() => {
    if (!loaded) return
    if (f.tags.length && !f.tags.every((s) => contents.tags.some((t) => tagMatches(s, t.tag)))) f.tags = f.tags.filter((s) => contents.tags.some((t) => tagMatches(s, t.tag)))
    if (f.type && !presentTypes.includes(f.type)) f.type = ''
    // Hidden word pickers don't keep filtering the words.
    if (!wordsOnly && (f.pos || f.cefr)) {
      f.pos = ''
      f.cefr = ''
    }
  })
  const hasGrammar = $derived(contents.types.rule > 0 || contents.tags.some((t) => t.tag.startsWith('Grammar/') || t.tag === 'Grammar' || t.tag === 'Grammar theory'))
  // The theory belongs to the grammar cards: offered while looking at them.
  const showHandbook = $derived(hasGrammar && !f.q.trim() && (contents.types.rule ? f.type === 'rule' : f.type !== 'word'))
  const chips = $derived(libraryChips(f))
  const filtered = $derived(chips.length > 0 || !!f.type)
  let filterOpen = $state(false)
  // Like the review filter (library.libraryFacets): a type, part of speech,
  // level or state is counted under the other picks, so the rest of its row
  // stays on offer (the type chips switch modes); tags drill down. Picked
  // options always stay listed so they can be taken off.
  const facets = $derived(loaded ? libraryFacets(words.all!, facts.all!, deckId, f) : null)
  const typeCounts = $derived<Partial<Record<CardType, number>>>(facets?.types ?? {})
  const wordsOnly = $derived(f.type === 'word' || (presentTypes.length === 1 && presentTypes[0] === 'word'))

  const SORT_NAMES = $derived<Partial<Record<LibrarySort, string>>>({
    recent: f.q.trim() ? 'Best match' : 'Recent',
    alpha: 'A–Z',
    ...(wordsOnly ? { freq: 'Most common' } : {}),
    difficulty: 'Hardest',
  })
  const dirs: Direction[] = ['forward', 'reverse']
  const dirName: Record<Direction, string> = { forward: 'EN→RU', reverse: 'RU→EN' }

  function more(node: HTMLElement) {
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) shown += 120
    })
    io.observe(node)
    return { destroy: () => io.disconnect() }
  }

  // Everything the chips show; the type keeps its own row.
  function clearFilters() {
    f.tags = []
    f.status = ''
    f.pos = ''
    f.cefr = ''
    f.state = ''
  }

  // Not while the list is narrowed: that search is about this deck.
  const others = $derived(loaded && !chips.length ? elsewhere(words.all!, facts.all!, deckList, deckId, f) : [])
  const FEW = 3

  const from = encodeURIComponent('/words')
  const openWord = (id: string) => navigate(`/word/${id}?from=${from}`)
  const openFact = (id: string) => navigate(`/fact/${id}?from=${from}`)

  // Instant reference dictionary lookup in an EN↔RU deck when searching.
  let rawDictEntries = $state<AutofillResult[]>([])
  let addingDictKey = $state<string | null>(null)

  const hasEnRuDict = $derived(!!deck && hasDeckLanguages(deck) && isEnRuDeck(deck) && status.me?.dictionary !== false)
  const canSearchDict = $derived(
    hasEnRuDict && status.online &&
    f.q.trim().length >= 2 && (!f.type || f.type === 'word') && !f.tags.length && !f.state && !f.status,
  )

  $effect(() => {
    const q = f.q.trim()
    const dId = deckId
    if (!canSearchDict) {
      rawDictEntries = []
      return
    }
    const ctrl = new AbortController()
    const timer = setTimeout(() => {
      void api.dictionary(q, dId, 6, ctrl.signal).then(
        (res) => {
          if (!ctrl.signal.aborted) rawDictEntries = res.available ? res.entries : []
        },
        () => {
          if (!ctrl.signal.aborted) rawDictEntries = []
        },
      )
    }, 140)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  })

  const existingKeys = $derived(
    new Set((words.all ?? []).filter((w) => w.deckId === deckId).map((w) => dedupeKey(w.term, w.pos))),
  )
  const dictEntries = $derived(
    rawDictEntries.filter((e) => !e.duplicate && !existingKeys.has(dedupeKey(e.draft.term, e.draft.pos))),
  )

  async function addDictEntry(entry: AutofillResult) {
    const d = entry.draft
    const k = dedupeKey(d.term, d.pos)
    if (addingDictKey) return
    addingDictKey = k
    try {
      const w: WordItem = await api.createWord({
        ...(deckId ? { deckId } : {}),
        term: d.term,
        pos: d.pos,
        translations: d.translations,
        ipa: d.ipa,
        examples: d.examples,
        note: d.note,
        cefr: d.cefr,
      })
      words.upsert(w)
      session.markStale()
      haptic.notify('success')
      showToast(`Added “${w.term}”`, {
        action: {
          label: 'Undo',
          run: () =>
            void api.deleteWord(w.id).then(
              () => (words.remove(w.id), session.markStale()),
              (err) => showToast(`Not removed: ${errorText(err)}`),
            ),
        },
      })
    } catch (err) {
      showToast(`Not added: ${errorText(err)}`)
    } finally {
      addingDictKey = null
    }
  }
</script>

{#snippet card(r: Row)}
  {#if r.kind === 'word'}
    {@const w = r.item}
    <button class="row item" onclick={() => openWord(w.id)}>
      <span class="main">
        <span class="line1">
          <span class="term" lang="en">{w.term}</span>
          {#if posLabel(w.pos)}<span class="pos">{posLabel(w.pos)}</span>{/if}
          {#if w.status === 'rejected'}<span class="chip dropped">dropped</span>{/if}
        </span>
        <span class="tr" lang="ru">{w.translations.join(', ')}</span>
      </span>
      <span class="marks">
        {#each dirs as d (d)}{@const s = dirState(w.cards[d])}<StateMark state={s} title="{dirName[d]}: {s ? STATE_NAMES[s] : 'no card'}" />{/each}
      </span>
    </button>
  {:else}
    {@const x = r.item}
    <button class="row item" onclick={() => openFact(x.id)}>
      <span class="main">
        <!-- renderInline escapes before adding its own tags. -->
        <span class="q">{@html renderInline(x.front)}</span>
        {#if x.status === 'rejected' || factLine(x)}
          <span class="line2">{#if x.status === 'rejected'}<span class="chip dropped">dropped</span>{/if}<span class="cut">{factLine(x)}</span></span>
        {/if}
      </span>
      <span class="marks"><StateMark state={dirState(x.card)} /></span>
    </button>
  {/if}
{/snippet}

<div class="words-screen">
  <div class="screen" bind:this={wordsView.scroller} onscroll={(e) => (wordsView.scrollTop = e.currentTarget.scrollTop)}>
    <div class="screen-title">
      <h1>Cards</h1>
      <DeckSwitcher options={choices} selected={deckId} onselect={(id) => session.selectDeck(id)} end />
    </div>

    <div class="tools">
      <SearchBox bind:value={f.q} placeholder={hasEnRuDict ? 'Search cards or dictionary' : 'Search cards'} />
      <button class="filter" class:on={chips.length > 0} onclick={() => (filterOpen = true)} disabled={!facets} aria-haspopup="dialog" aria-label="Filter cards{chips.length ? `, ${chips.length} on` : ''}">
        <Icon name="filter" size={18} stroke={2} />
      </button>
    </div>

    {#if presentTypes.length > 1}
      <div class="types" role="radiogroup" aria-label="Card type">
        <button role="radio" aria-checked={!f.type} class:on={!f.type} onclick={() => (f.type = '')}>All</button>
        {#each presentTypes as t (t)}
          <button role="radio" aria-checked={f.type === t} class:on={f.type === t} onclick={() => (f.type = t)} disabled={!typeCounts[t] && f.type !== t}>{TYPE_NAMES[t]} <b>{typeCounts[t] ?? 0}</b></button>
        {/each}
      </div>
    {/if}

    {#if chips.length}
      <div class="chips-row">
        <FilterChips {chips} label="Filters" onopen={() => (filterOpen = true)} onremove={(c) => Object.assign(f, c.without)} onclear={clearFilters} />
      </div>
    {/if}

    {#if showHandbook}
      <button class="row handbook" onclick={() => navigate(`/handbook?deck=${deckId}&from=${from}`)}>
        <Icon name="words" size={18} />
        <span class="grow">Grammar handbook<span class="sub">The theory behind the rules</span></span>
        <Icon name="chevron" size={16} />
      </button>
    {/if}

    {#if !rows}
      {#if words.error || facts.error}
        <div class="empty">
          <Icon name="offline" size={40} stroke={1.4} />
          <p><strong>Couldn't load your cards</strong>{words.error || facts.error}</p>
          <button class="btn" onclick={() => (words.ensure(true), facts.ensure(true))}><Icon name="refresh" size={18} /> Try again</button>
        </div>
      {:else}
        <div class="group skel-group" aria-label="Loading">
          {#each [62, 48, 70, 54, 66, 44] as w, i (i)}
            <div class="row"><span class="skel" style="width: {w}%; height: 14px"></span><span class="skel" style="width: {w - 22}%"></span></div>
          {/each}
        </div>
      {/if}
    {:else if !rows.length && !dictEntries.length && !others.length}
      <div class="empty">
        <Icon name={f.q ? 'search' : 'words'} size={40} stroke={1.4} />
        {#if f.q || filtered}
          <p><strong>No matches</strong>{f.q ? `Nothing contains “${f.q.trim()}”${filtered ? ' with these filters' : ''}.` : 'No card fits these filters.'}</p>
          {#if filtered}<button class="btn" onclick={() => (clearFilters(), (f.type = ''))}>Clear filters</button>{/if}
        {:else}
          <p><strong>No cards in {deck?.name ?? 'this deck'} yet</strong>Add words you meet, questions to remember, or grammar rules to practise.</p>
        {/if}
        <button class="btn primary" onclick={() => openAdd(deck, '/words', f.q.trim() ? { term: f.q.trim() } : {})}><Icon name="plus" size={18} /> {f.q.trim() ? `Add “${f.q.trim()}”` : 'Add a card'}</button>
      </div>
    {:else}
      {#if rows.length || others.length}
        <div class="list-head">
          <span>{countLine(rows.length, total)}</span>
          {#if rows.length}
            <label class="sort">
              <span>{SORT_NAMES[f.sort] ?? SORT_NAMES.recent}</span><Icon name="chevron" size={12} stroke={2.4} />
              <select bind:value={f.sort} aria-label="Sort">
                {#each Object.entries(SORT_NAMES) as [k, v] (k)}<option value={k}>{v}</option>{/each}
              </select>
            </label>
          {/if}
        </div>
      {/if}
      {#if rows.length}
        <div class="group">
          {#each rows.slice(0, shown) as r (r.id)}{@render card(r)}{/each}
        </div>
        {#if rows.length > shown}<div class="sentinel" use:more></div>{/if}
      {/if}

      {#each others as d (d.id)}
        <div class="section-label more-label">In {d.name}</div>
        <div class="group">
          {#each d.rows.length > FEW + 1 ? d.rows.slice(0, FEW) : d.rows as r (r.id)}{@render card(r)}{/each}
          {#if d.rows.length > FEW + 1}
            <button class="row all" onclick={() => session.selectDeck(d.id)}>All {d.rows.length} in {d.name}</button>
          {/if}
        </div>
      {/each}

      {#if dictEntries.length}
        <div class="section-label more-label">{rows.length ? 'Dictionary' : `Not in ${deck?.name ?? 'your deck'} yet · Dictionary`}</div>
        <div class="group">
          {#each dictEntries as entry (entry.draft.term + ':' + entry.draft.pos)}
            {@const d = entry.draft}
            {@const k = dedupeKey(d.term, d.pos)}
            <div class="row item">
              <button class="dict-open" onclick={() => openAdd(deck, '/words', { term: d.term })}>
                <span class="line1">
                  <span class="term" lang="en">{d.term}</span>
                  {#if d.ipa}<span class="ipa">/{d.ipa}/</span>{/if}
                  {#if posLabel(d.pos)}<span class="pos">{posLabel(d.pos)}</span>{/if}
                  {#if d.cefr}<span class="dict-cefr">{d.cefr}</span>{/if}
                </span>
                <span class="tr" lang="ru">{d.translations.join(', ')}</span>
                {#if d.examples[0]}<span class="dict-ex" lang="en">{d.examples[0].text}</span>{/if}
              </button>
              <button class="dict-add" disabled={addingDictKey === k} onclick={() => void addDictEntry(entry)}>Add</button>
            </div>
          {/each}
        </div>
      {/if}
    {/if}
  </div>

  {#if filterOpen && facets}
    <LibraryFilterSheet filter={f} {facets} words={wordsOnly} count={rows?.length ?? 0} onchange={(patch) => Object.assign(f, patch)} onclear={clearFilters} onclose={() => (filterOpen = false)} />
  {/if}

  <button class="fab" onclick={() => openAdd(deck, '/words')} aria-label="Add a card"><Icon name="plus" size={26} stroke={2.2} /></button>
</div>

<style>
  .words-screen {
    position: relative;
    height: 100%;
  }
  .screen {
    padding-bottom: 96px;
  }
  /* Search and filter stay in reach while the list scrolls. */
  .tools {
    position: sticky;
    top: -8px;
    z-index: 2;
    display: flex;
    gap: 8px;
    padding: 4px 0 8px;
    background: var(--bg);
  }
  .tools :global(.searchbox) {
    flex: 1;
    min-width: 0;
  }
  .filter {
    flex: none;
    width: 44px;
    height: 44px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: var(--radius-m);
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--muted);
    transition:
      transform var(--t-press) var(--ease-out),
      background-color var(--t-fast) ease,
      border-color var(--t-fast) ease,
      color var(--t-fast) ease;
  }
  .filter:active {
    transform: scale(0.94);
  }
  .filter.on {
    color: var(--accent);
    background: var(--accent-soft);
    border-color: var(--accent-ring);
  }
  .chips-row {
    --bleed: 16px;
    margin-top: -4px;
  }
  .list-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 36px;
    padding: 0 2px 0 4px;
    font-size: 13px;
    font-weight: 500;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  /* A native select under its value: one tap opens the system picker. */
  .sort {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 36px;
    padding: 0 4px;
  }
  .sort :global(svg) {
    transform: rotate(90deg);
  }
  .sort select {
    position: absolute;
    inset: -4px -4px -4px -20px;
    width: auto;
    height: 44px;
    padding: 0;
    opacity: 0;
    cursor: pointer;
  }
  .item {
    min-height: 60px;
  }
  .main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  .line1 {
    display: flex;
    align-items: baseline;
    gap: 6px;
    min-width: 0;
  }
  .term {
    font-family: var(--font-word);
    font-weight: var(--word-list-weight, 600);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }
  .pos {
    flex: none;
    font: italic 400 13.5px/1.2 var(--font-serif);
    color: var(--faint);
  }
  .dropped {
    flex: none;
    align-self: center;
    color: var(--again);
  }
  .tr {
    font-size: 15px;
    color: var(--muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .marks {
    flex: none;
    display: flex;
    gap: 5px;
  }
  .sentinel {
    height: 1px;
  }
  .fab {
    position: absolute;
    /* Clear of the tab bar (24px) and in from its last tab; in a wide window,
       over the end of the column. */
    right: max(calc(20px + var(--sar)), calc((100% - var(--col)) / 2 + 4px));
    bottom: 24px;
    width: 58px;
    height: 58px;
    border-radius: 29px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--cta-text);
    background: var(--cta);
    box-shadow: var(--shadow-lift);
    transition: transform var(--t-press) var(--ease-out);
  }
  .fab:active {
    transform: scale(0.92);
  }
  /* Padded vertically (and pulled back by the margin) so the chips' 44px hit
     areas fit inside the scroller, which clips. */
  .types {
    display: flex;
    gap: 6px;
    overflow-x: auto;
    margin: -4px -16px 0;
    padding: 7px 16px;
    scrollbar-width: none;
  }
  .types::-webkit-scrollbar {
    display: none;
  }
  .types button {
    position: relative;
    flex: none;
    height: 30px;
    padding: 0 11px;
    border-radius: 999px;
    font-size: 13.5px;
    font-weight: 500;
    color: var(--muted);
    border: 1px solid var(--border);
    font-variant-numeric: tabular-nums;
  }
  .types button::after {
    content: '';
    position: absolute;
    inset: -7px -3px;
  }
  .types button b {
    font: 600 11.5px/1 var(--mono);
    color: var(--faint);
  }
  .types button.on {
    color: var(--accent);
    background: var(--accent-soft);
    border-color: var(--accent-ring);
  }
  .types button.on b {
    color: inherit;
  }
  .q {
    font-family: var(--font-display);
    font-weight: 600;
    line-height: 1.35;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    overflow-wrap: anywhere;
  }
  .q :global(code) {
    font-family: var(--mono);
    font-size: 0.86em;
    font-weight: 500;
  }
  .q :global(em.wl) {
    color: var(--muted);
  }
  .line2 {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    font-size: 13px;
    color: var(--muted);
  }
  .cut {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .handbook {
    padding: 9px 14px;
    margin: 2px 0 10px;
    border-radius: var(--radius-m);
    border: 1px solid var(--border);
    color: var(--accent);
    background-color: var(--surface);
  }
  .handbook .grow {
    color: var(--text);
    font-weight: 600;
  }
  .handbook .sub {
    font-weight: 400;
  }
  /* What else the search found, under the list. */
  .more-label {
    margin-top: 16px;
  }
  .all {
    color: var(--accent);
    font-weight: 500;
  }
  .dict-open {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
    text-align: left;
  }
  .ipa {
    flex: none;
    font-size: 13.5px;
    color: var(--muted);
  }
  .dict-cefr {
    flex: none;
    font-size: 12px;
    font-weight: 600;
    color: var(--faint);
  }
  .dict-ex {
    font-size: 13.5px;
    color: var(--faint);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .dict-add {
    position: relative;
    flex: none;
    min-height: 34px;
    padding: 0 12px;
    border-radius: 17px;
    font-size: 14px;
    font-weight: 600;
    color: var(--accent);
    background: var(--accent-soft);
    transition: transform var(--t-press) var(--ease-out);
  }
  .dict-add::after {
    content: '';
    position: absolute;
    inset: -6px -4px;
  }
  .dict-add:active {
    transform: scale(0.95);
  }
</style>
