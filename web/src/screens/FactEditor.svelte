<script lang="ts">
  import { cleanFact, type ReviewLog } from '@recall/core'
  import { onDestroy, tick } from 'svelte'
  import AddTypeSwitch from '../components/AddTypeSwitch.svelte'
  import CardState from '../components/CardState.svelte'
  import EditorFoot from '../components/EditorFoot.svelte'
  import ExercisePool from '../components/ExercisePool.svelte'
  import Header from '../components/Header.svelte'
  import TagSuggest from '../components/TagSuggest.svelte'
  import Icon from '../components/Icon.svelte'
  import Markdown from '../components/Markdown.svelte'
  import { api, editOutbox } from '../lib/app.svelte.ts'
  import { HttpError, NetworkError } from '../lib/api.ts'
  import { autogrow } from '../lib/autogrow.ts'
  import { dropCard, restoreCard } from '../lib/drop.ts'
  import { duplicateFact } from '../lib/factFilter.ts'
  import { facts } from '../lib/facts.svelte.ts'
  import { session } from '../lib/review.svelte.ts'
  import { back, navigate, router } from '../lib/router.svelte.ts'
  import { shortDate } from '../lib/settings.ts'
  import { haptic } from '../lib/telegram.ts'
  import { setUnsaved } from '../lib/unsaved.ts'
  import { errorText, showToast } from '../lib/toast.svelte.ts'
  import type { DeckWithCounts, FactItem } from '../lib/types.ts'

  // One fact: its question, answer (Markdown, with a preview), tags and
  // deck; its card's state and history; its exercise pool (a grammar rule
  // has three or more); suspend, drop and delete (undoable). `id = 'new'`
  // writes new cards one after another into the chosen deck; with ?rule=1 it
  // starts a grammar rule and opens it after the add, to fill the pool.
  // One tap saves the edits and goes back, and so does Back itself, as in the
  // word editor.
  let { id }: { id: string } = $props()
  const isNew = $derived(id === 'new')
  const asRule = router.route.query.get('rule') === '1'

  interface Form {
    deckId: string
    front: string
    back: string
    tags: string
  }

  const LAST_TOPIC = 'lastTopic'
  const readLast = () => {
    try {
      return localStorage.getItem(LAST_TOPIC) ?? ''
    } catch {
      return ''
    }
  }
  const remember = (deckId: string) => {
    try {
      localStorage.setItem(LAST_TOPIC, deckId)
    } catch {
      // No storage: the next add starts from the deck under review.
    }
  }

  const decks = $derived(Object.values(session.decks))
  const deckTags = (id: string) => ((session.decks[id] as Partial<DeckWithCounts> | undefined)?.tags ?? []).map((t) => t.tag)

  let fact = $state.raw<FactItem | null>(null)
  let logs = $state.raw<ReviewLog[]>([])
  let form = $state<Form | null>(null)
  let saved = ''
  let error = $state('')
  let saving = $state(false)
  let preview = $state(false)
  let gone = false
  // The server said the question exists (a copy not cached here).
  let serverDup = $state<{ id: string; front: string; deckId: string } | null>(null)
  let frontInput: HTMLTextAreaElement | undefined = $state()

  const toInput = (f: Form) => ({ front: f.front, back: f.back, tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean) })
  const key = (f: Form) => JSON.stringify({ ...toInput(f), deckId: f.deckId })

  function adopt(f: FactItem) {
    fact = f
    form = { deckId: f.deckId, front: f.front, back: f.back, tags: f.tags.join(', ') }
    saved = key(form)
  }

  ;(() => {
    if (isNew) {
      const f: Form = { deckId: router.route.query.get('deck') || readLast() || session.deckId, front: router.route.query.get('term') ?? '', back: '', tags: asRule ? 'Grammar' : '' }
      form = f
      saved = key(f)
      return
    }
    // Paint at once from the device's copy or today's queue; the fetch brings logs and the latest.
    const queued = session.fact(id)
    const cached = facts.get(id) ?? (queued ? ({ ...queued, card: null } as FactItem) : undefined)
    if (cached) adopt(cached)
  })()
  // New card: a known deck, else the one under review, else the first.
  $effect(() => {
    if (!isNew || !form || !decks.length) return
    if (!decks.some((d) => d.id === form!.deckId)) {
      form.deckId = session.decks[session.deckId] ? session.deckId : decks[0]!.id
      saved = key(form)
    }
  })

  async function load() {
    if (isNew) return
    try {
      const d = await api.fact(id)
      // Edits made offline and not sent yet show over the server's copy.
      const pending = editOutbox.get('fact', id)
      if (pending) d.fact = { ...d.fact, ...(pending as Partial<FactItem>) }
      if (!form || !dirty) adopt(d.fact)
      else fact = d.fact
      logs = d.logs
      error = ''
    } catch (e) {
      if (!fact) error = errorText(e)
    }
  }
  void load()
  void facts.restore()

  const dirty = $derived(!!form && key(form) !== saved)
  // A new card's empty answer is said only once the answer box was left (or
  // Add tapped): not in red before anything was typed there.
  let answerLeft = $state(false)
  const problem = $derived.by(() => {
    if (!form) return ''
    if (isNew && !form.front.trim() && !form.back.trim()) return ''
    const r = cleanFact(toInput(form))
    return 'error' in r ? (r.error === 'front is empty' ? 'Write the question.' : r.error === 'back is empty' ? 'Write the answer.' : r.error) : ''
  })
  // The same question already in the chosen deck, caught as you type.
  const dup = $derived.by(() => {
    if (!form) return null
    const local = duplicateFact(facts.all, form.deckId, form.front, fact?.id)
    if (local) return { id: local.id, front: local.front, deckId: local.deckId }
    return serverDup && serverDup.deckId === form.deckId && serverDup.id !== fact?.id ? serverDup : null
  })
  // A server duplicate only holds for the question it was about.
  $effect(() => {
    void form?.front
    void form?.deckId
    serverDup = null
  })
  const deckName = (deckId: string) => decks.find((d) => d.id === deckId)?.name ?? fact?.deckName ?? 'this deck'

  function after(f: FactItem) {
    facts.upsert(f)
    session.patchFact(f)
    session.markStale()
  }

  function conflict(e: unknown) {
    const ex = e instanceof HttpError && e.status === 409 ? (e.data.existing as { id: string; front: string; deckId: string } | undefined) : undefined
    if (ex) serverDup = { id: ex.id, front: ex.front, deckId: ex.deckId }
    return !!ex
  }

  async function save(opts: { quiet?: boolean } = {}): Promise<boolean> {
    if (!form || !fact || saving || problem || dup) return false
    if (!dirty) return true
    const snapshot = key(form)
    const patch = { ...toInput(form), ...(form.deckId !== fact.deckId ? { deckId: form.deckId } : {}) }
    saving = true
    try {
      const f = await api.updateFact(id, patch)
      editOutbox.supersede('fact', id, patch)
      if (!gone) adopt(f)
      else saved = snapshot
      after(f)
      if (!opts.quiet) showToast('Saved')
      return true
    } catch (e) {
      if (e instanceof NetworkError) return keepOffline(patch, snapshot)
      if (!conflict(e)) showToast(`Not saved: ${errorText(e)}`)
      return false
    } finally {
      saving = false
    }
  }

  // The button under the form: what was changed is saved, and back. Not
  // saved, it stays; so does a rule just added, while it needs exercises.
  async function done() {
    if (!dirty) return back()
    if ((await save()) && !(asRule && (exercises ?? 0) < 3)) back()
  }

  // Offline: the edit waits on the device (sent with the ratings) and shows
  // everywhere at once.
  function keepOffline(patch: { front: string; back: string; tags: string[]; deckId?: string }, snapshot: string): boolean {
    if (!fact) return false
    editOutbox.add('fact', id, patch)
    const f: FactItem = { ...fact, ...patch, ...(patch.deckId ? { deckName: deckName(patch.deckId) } : {}) }
    if (!gone) adopt(f)
    else saved = snapshot
    after(f)
    showToast("Saved on this device — it syncs when you're online")
    return true
  }

  // New cards: add, then clear the question and answer for the next one
  // (deck and tags stay), cursor back in the question. A new grammar rule
  // opens in its editor instead, at the exercise pool.
  async function add() {
    answerLeft = true
    if (!form || saving || problem || dup || !form.front.trim()) return
    const input = { deckId: form.deckId, ...toInput(form) }
    saving = true
    try {
      const f = await api.createFact(input)
      after(f)
      remember(f.deckId)
      if (asRule) {
        saved = key(form)
        navigate(`/fact/${f.id}?from=${fromPath}&rule=1`, { replace: true })
        return
      }
      form.front = ''
      form.back = ''
      saved = key(form)
      preview = false
      haptic.notify('success')
      showToast(`Added to ${f.deckName}`, {
        action: {
          label: 'Undo',
          run: () =>
            void api.deleteFact(f.id).then(
              () => {
                facts.remove(f.id)
                session.markStale()
              },
              (e) => showToast(errorText(e)),
            ),
        },
      })
      await tick()
      frontInput?.focus()
    } catch (e) {
      if (!conflict(e)) showToast(`Not added: ${errorText(e)}`)
    } finally {
      saving = false
    }
  }

  $effect(() => setUnsaved('fact', dirty))

  onDestroy(() => {
    setUnsaved('fact', false)
    gone = true
    if (!isNew && dirty && !problem && !dup && fact) void save()
  })

  // Dropped: never shown again, kept so it isn't added again.
  async function drop(on: boolean) {
    if (!fact || !form) return
    if (dirty && !(await save({ quiet: true }))) return
    if (on) {
      dropCard('fact', fact.id, fact.front)
      back()
    } else {
      restoreCard('fact', fact.id, fact.front)
      fact = { ...fact, status: 'active' }
    }
  }

  function remove() {
    if (!fact) return
    saved = form ? key(form) : saved
    facts.deleteWithUndo(fact, () => void session.refresh())
    session.dropWord(fact.id)
    session.markStale()
    back()
  }

  async function toggleSuspend() {
    const c = fact?.card
    if (!fact || !c) return
    const on = !c.suspended
    const set = (s: boolean) => {
      if (!fact?.card) return
      const next = { ...fact, card: { ...fact.card, suspended: s } }
      fact = next
      facts.upsert(next)
      session.patchFact(next)
    }
    set(on)
    haptic.select()
    try {
      const r = await api.suspendFact(fact.id, on)
      fact = { ...r, front: fact.front, back: fact.back, tags: fact.tags }
      facts.upsert(r)
      session.markStale()
    } catch (e) {
      set(!on)
      showToast(errorText(e))
    }
  }

  // A rule is a card with three exercises or more; one just added is still
  // to get them. The count is the pool's once it has loaded.
  let exercises = $state<number>()
  const isRule = $derived(asRule || (exercises ?? fact?.exercises?.active ?? 0) >= 3)
  const fromPath = encodeURIComponent(router.route.query.get('from') ?? '/words')
</script>

<div class="editor">
  <div class="screen">
    <Header title={isNew ? 'Add' : isRule ? 'Grammar rule' : 'Question'} />
    {#if isNew}<AddTypeSwitch current={asRule ? 'rule' : 'question'} deck={form ? session.decks[form.deckId] : undefined} />{/if}
    {#if isNew && !decks.length}
      <div class="empty">
        <Icon name="words" size={40} stroke={1.4} />
        <p><strong>No decks yet</strong>Cards live in decks such as “Programming”. Create one in Settings first.</p>
        <button class="btn primary" onclick={() => navigate('/settings', { replace: true })}>Open Settings</button>
      </div>
    {:else if !form || (!isNew && !fact)}
      {#if error}
        <div class="empty">
          <p><strong>Couldn't open this card</strong>{error}</p>
          <button class="btn" onclick={load}><Icon name="refresh" size={18} /> Try again</button>
        </div>
      {:else}
        <div class="fields" aria-label="Loading">
          {#each [60, 160, 44, 44] as h, i (i)}<span class="skel" style="height: {h}px; border-radius: 12px"></span>{/each}
        </div>
      {/if}
    {:else}
      {#if fact}
        <div class="meta">
          <span>{fact.createdBy === 'import' ? 'Imported' : 'Added'} {shortDate(fact.createdAt)}</span>
          {#if fact.status === 'rejected'}<span class="chip status rejected">dropped</span>{/if}
        </div>
      {/if}
      <div class="fields">
        <label class="field">
          <span class="field-label">{isRule ? 'Rule' : 'Question'}</span>
          <!-- svelte-ignore a11y_autofocus -->
          <textarea bind:this={frontInput} bind:value={form.front} maxlength="2000" use:autogrow={form.front} rows="1" placeholder={asRule ? 'Present Perfect vs Past Simple' : 'What is …?'} autofocus={isNew}></textarea>
        </label>
        {#if dup}
          <div class="dup" role="alert">
            <span>Already in {deckName(dup.deckId)}: <b>{dup.front}</b></span>
            <button class="btn small" onclick={() => navigate(`/fact/${dup.id}?from=${fromPath}`, { replace: !isNew })}>Open</button>
          </div>
        {/if}
        <div class="field">
          <span class="label-row">
            <span class="field-label">Answer <em>Markdown</em></span>
            <span class="seg" role="tablist" aria-label="Answer view">
              <button role="tab" aria-selected={!preview} class:on={!preview} onclick={() => (preview = false)}>Edit</button>
              <button role="tab" aria-selected={preview} class:on={preview} onclick={() => (preview = true)}>Preview</button>
            </span>
          </span>
          {#if preview}
            <div class="preview" role="tabpanel">
              {#if form.back.trim()}<Markdown source={form.back} />{:else}<p class="faint">Nothing to preview yet.</p>{/if}
            </div>
          {:else}
            <textarea class="answer" onblur={() => (answerLeft = true)} bind:value={form.back} maxlength="20000" use:autogrow={form.back} rows="5" spellcheck="false" placeholder={asRule ? 'The rule in a few lines, with an example' : '**Key point** first; - lists, `code`, ``` blocks'}></textarea>
          {/if}
        </div>
        <label class="field">
          <span class="field-label">Tags</span>
          <input bind:value={form.tags} placeholder="comma-separated; a/b nests" autocomplete="off" autocapitalize="off" />
          <TagSuggest bind:value={form.tags} tags={deckTags(form.deckId)} />
        </label>
        <label class="field">
          <span class="field-label">Deck{#if fact && form.deckId !== fact.deckId}&nbsp;<em>moves there on save</em>{/if}</span>
          <select bind:value={form.deckId}>
            {#each decks as d (d.id)}<option value={d.id}>{d.name}</option>{/each}
            {#if fact && !decks.some((d) => d.id === fact?.deckId)}<option value={fact.deckId}>{fact.deckName}</option>{/if}
          </select>
        </label>
      </div>

      {#if fact?.card}
        <div class="section-label">Card</div>
        <div class="group">
          <CardState card={fact.card} {logs} onsuspend={() => void toggleSuspend()} />
        </div>
      {/if}
      {#if fact}
        <ExercisePool factId={fact.id} start={asRule} bind:count={exercises} />
        <EditorFoot dropped={fact.status === 'rejected'} ondrop={(on) => void drop(on)} onremove={remove} />
      {:else if asRule}
        <p class="hint">Next: three or more exercises, so the rule is reviewed by tapping through them.</p>
      {/if}
    {/if}
  </div>
  {#if form && (fact || (isNew && decks.length))}
    <div class="action-bar">
      {#if problem && !(isNew && !answerLeft && !form.back.trim())}<p class="problem" role="alert">{problem}</p>{/if}
      {#if isNew}
        <button class="btn primary" onclick={add} disabled={!form.front.trim() || !!problem || !!dup || saving}>{saving ? 'Adding…' : `Add to ${deckName(form.deckId)}`}</button>
      {:else}
        <button class="btn" class:primary={dirty || saving} onclick={done} disabled={(dirty && (!!problem || !!dup)) || saving}>{saving ? 'Saving…' : dirty ? 'Save' : 'Done'}</button>
      {/if}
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
  .status.rejected {
    color: var(--again);
  }
  .label-row {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 8px;
  }
  /* The small segmented control beside a label: 30px to look at, 44px to hit. */
  .seg {
    padding: 2px;
    border-radius: var(--radius-s);
  }
  .seg button {
    position: relative;
    min-height: 30px;
    padding: 0 12px;
    border-radius: calc(var(--radius-s) - 2px);
    font-size: 13px;
    font-weight: 500;
  }
  .seg button::after {
    content: '';
    position: absolute;
    inset: -7px 0;
  }
  .answer {
    min-height: 140px;
    font-size: 16px;
  }
  /* The answer as the card will show it. */
  .preview {
    min-height: 140px;
    padding: 12px 16px;
    border-radius: var(--radius-m);
    border: 1px solid var(--border);
    background: var(--surface);
    font-size: 17px;
    line-height: 1.5;
    overflow-x: hidden;
  }
  .faint {
    margin: 0;
    color: var(--faint);
  }
  .dup {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: -6px;
    padding: 10px 12px;
    border-radius: var(--radius-m);
    border: 1px solid color-mix(in srgb, var(--hard) 28%, transparent);
    background: var(--hard-bg);
    color: var(--hard);
    font-size: 14px;
  }
  .dup span {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .hint {
    margin: 16px 4px 0;
    font-size: 13px;
    color: var(--faint);
    text-wrap: pretty;
  }
</style>
