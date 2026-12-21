<script lang="ts">
  import { cleanWord, formsLine, type Direction, type ReviewLog } from '@recall/core'
  import { onDestroy } from 'svelte'
  import CardState from '../components/CardState.svelte'
  import EditorFoot from '../components/EditorFoot.svelte'
  import Header from '../components/Header.svelte'
  import Icon from '../components/Icon.svelte'
  import WordFields from '../components/WordFields.svelte'
  import { NetworkError } from '../lib/api.ts'
  import { api, editOutbox } from '../lib/app.svelte.ts'
  import { dropCard, restoreCard } from '../lib/drop.ts'
  import { session } from '../lib/review.svelte.ts'
  import { back } from '../lib/router.svelte.ts'
  import { shortDate } from '../lib/settings.ts'
  import { haptic } from '../lib/telegram.ts'
  import { setUnsaved } from '../lib/unsaved.ts'
  import { errorText, showToast } from '../lib/toast.svelte.ts'
  import type { CardSummary, DeckWithCounts, WordItem } from '../lib/types.ts'
  import { formFrom, formToInput, type WordForm } from '../lib/wordForm.ts'
  import { words } from '../lib/words.svelte.ts'

  // A word with all its fields and both cards. One tap saves the edits and
  // goes back to where it was opened from (Back saves them too, so nothing is
  // lost); drop and delete are undoable.
  let { id }: { id: string } = $props()

  let word = $state.raw<WordItem | null>(null)
  let logs = $state.raw<ReviewLog[]>([])
  let form = $state<WordForm | null>(null)
  let saved = ''
  let error = $state('')
  let saving = $state(false)
  let gone = false

  function adopt(w: WordItem) {
    word = w
    form = formFrom(w)
    saved = JSON.stringify(formToInput(form))
  }
  // Paint at once from the cached list; the fetch below brings logs and the latest state.
  ;(() => {
    const cached = words.get(id)
    if (cached) adopt(cached)
  })()

  async function load() {
    try {
      const d = await api.word(id)
      // Edits made offline and not sent yet show over the server's copy.
      const pending = editOutbox.get('word', id)
      if (pending) d.word = { ...d.word, ...(pending as Partial<WordItem>) }
      // Don't clobber edits made while it loaded.
      if (!form || !dirty) adopt(d.word)
      else word = d.word
      logs = d.logs
      error = ''
    } catch (e) {
      if (!word) error = errorText(e)
    }
  }
  void load()

  const dirty = $derived(!!form && JSON.stringify(formToInput(form)) !== saved)
  const problem = $derived.by(() => {
    if (!form) return ''
    const r = cleanWord(formToInput(form))
    return 'error' in r ? (r.error === 'at least one translation is required' ? 'Add at least one translation.' : r.error) : ''
  })

  async function save(opts: { quiet?: boolean } = {}): Promise<boolean> {
    if (!form || !word || saving || problem) return false
    const input = formToInput(form)
    if (!dirty) return true
    saving = true
    try {
      const w = await api.updateWord(id, input)
      editOutbox.supersede('word', id, input)
      if (!gone) adopt(w)
      else saved = JSON.stringify(input)
      words.upsert(w)
      // The review card it was opened from shows the fix at once.
      session.patchWord(w)
      session.markStale()
      if (!opts.quiet) showToast('Saved')
      return true
    } catch (e) {
      if (e instanceof NetworkError) return keepOffline(input)
      showToast(`Not saved: ${errorText(e)}`)
      return false
    } finally {
      saving = false
    }
  }

  // The button under the form: what was changed is saved, and back. Not
  // saved, it stays here.
  async function done() {
    if (!dirty || (await save())) back()
  }

  // Offline: the edit waits on the device (sent with the ratings) and shows
  // everywhere at once.
  function keepOffline(input: ReturnType<typeof formToInput>): boolean {
    if (!word) return false
    editOutbox.add('word', id, { ...input })
    const w = { ...word, ...input, ipa: input.ipa ?? null, note: input.note ?? null, cefr: input.cefr ?? null, tags: input.tags ?? [] } as WordItem
    if (!gone) adopt(w)
    else saved = JSON.stringify(input)
    words.upsert(w)
    session.patchWord(w)
    showToast("Saved on this device — it syncs when you're online")
    return true
  }

  // Edits not saved yet: Telegram asks before closing, updates wait.
  $effect(() => setUnsaved('word', dirty))

  // Leaving with unsaved (valid) edits keeps them.
  onDestroy(() => {
    setUnsaved('word', false)
    gone = true
    if (dirty && !problem && word) void save({ quiet: false })
  })

  // Dropped: never shown again, kept so it isn't added again.
  async function drop(on: boolean) {
    if (!word || !form) return
    if (dirty && !(await save({ quiet: true }))) return
    if (on) {
      dropCard('word', word.id, word.term)
      back()
    } else {
      restoreCard('word', word.id, word.term)
      word = { ...word, status: 'active' }
    }
  }

  function remove() {
    if (!word) return
    // Nothing left to save once it's gone.
    saved = form ? JSON.stringify(formToInput(form)) : saved
    words.deleteWithUndo(word, () => void session.refresh())
    session.dropWord(word.id)
    session.markStale()
    back()
  }

  async function toggleCard(c: CardSummary) {
    if (!word) return
    const on = !c.suspended
    const patch = (s: boolean) => {
      if (!word) return
      const next = { ...word, cards: { ...word.cards, [c.direction]: { ...c, suspended: s } } }
      word = next
      words.upsert(next)
      session.patchWord(next)
    }
    patch(on)
    haptic.select()
    try {
      await api.suspendCard(c.id, on)
      session.markStale()
    } catch (e) {
      patch(!on)
      showToast(errorText(e))
    }
  }

  const DIRS: { d: Direction; name: string; does: string }[] = [
    { d: 'forward', name: 'EN → RU', does: 'recognise' },
    { d: 'reverse', name: 'RU → EN', does: 'recall' },
  ]

  const title = $derived(word?.term ?? 'Word')
</script>

<div class="editor">
  <div class="screen">
    <Header {title} />
    {#if !form || !word}
      {#if error}
        <div class="empty">
          <p><strong>Couldn't open this word</strong>{error}</p>
          <button class="btn" onclick={load}><Icon name="refresh" size={18} /> Try again</button>
        </div>
      {:else}
        <div class="fields" aria-label="Loading">
          {#each [48, 60, 44, 96, 64] as h, i (i)}<span class="skel" style="height: {h}px; border-radius: 12px"></span>{/each}
        </div>
      {/if}
    {:else}
      <div class="meta">
        {#if word.forms}<span class="forms" lang="en">{formsLine(word.forms)}</span>{/if}
        {#if word.freqRank}<span>#{word.freqRank.toLocaleString('en-US')} most common</span>{/if}
        <span>Added {shortDate(word.createdAt)}</span>
        {#if word.status === 'rejected'}<span class="chip status rejected">dropped</span>{/if}
      </div>

      <WordFields bind:form onsubmit={() => dirty && void done()} tags={((session.decks[word.deckId] as Partial<DeckWithCounts> | undefined)?.tags ?? []).map((t) => t.tag)} />

      {#if word.status === 'active' || word.cards.forward?.reps || word.cards.reverse?.reps}
        <div class="section-label">Cards</div>
        <div class="group">
          {#each DIRS as { d, name, does } (d)}
            {@const c = word.cards[d]}
            {#if c}<CardState card={c} logs={logs.filter((l) => l.cardId === c.id)} {name} {does} onsuspend={() => void toggleCard(c)} />{/if}
          {/each}
        </div>
      {/if}

      <EditorFoot dropped={word.status === 'rejected'} ondrop={(on) => void drop(on)} onremove={remove} />
    {/if}
  </div>

  {#if form && word}
    <div class="action-bar">
      {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
      <button class="btn" class:primary={dirty || saving} onclick={done} disabled={(dirty && !!problem) || saving}>{saving ? 'Saving…' : dirty ? 'Save' : 'Done'}</button>
    </div>
  {/if}
</div>

<style>
  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 10px;
    margin: -4px 4px 14px;
    font-size: 13px;
    color: var(--muted);
  }
  .forms {
    color: var(--text);
    font-weight: 500;
  }
  .status.rejected {
    color: var(--again);
  }
</style>
