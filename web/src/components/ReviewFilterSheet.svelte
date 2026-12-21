<script lang="ts">
  import { CEFR_LEVELS, cleanReviewFilter, type ReviewFilter } from '@recall/core'
  import { untrack } from 'svelte'
  import { api, status } from '../lib/app.svelte.ts'
  import { directionName, posChip, toggleIn, TYPE_NAMES } from '../lib/reviewFilter.ts'
  import { errorText } from '../lib/toast.svelte.ts'
  import type { ReviewOptions } from '../lib/types.ts'
  import ChoiceRow from './ChoiceRow.svelte'
  import Icon from './Icon.svelte'
  import Sheet from './Sheet.svelte'
  import TagTree from './TagTree.svelte'

  // "What to review" for one deck: card types, tags, and for words part of
  // speech, level and direction; empty = everything. Within a row the picks
  // add up (any of them: B2 and C1), except tags, which narrow (cards with
  // all of them); the rows narrow each other. The server offers only options
  // that have cards under the rest of the draft, plus the picked ones.
  // Today's count follows the draft; Done saves it on the deck.
  let {
    deckId,
    deckName,
    langs,
    initial,
    onsave,
    onclose,
  }: {
    deckId: string
    deckName: string
    langs: [string | null, string | null]
    initial: ReviewFilter | null
    onsave: (f: ReviewFilter | null) => Promise<boolean>
    onclose: () => void
  } = $props()

  let draft = $state<ReviewFilter | null>((() => initial)())
  let options = $state.raw<ReviewOptions | null>(null)
  let error = $state('')
  let saving = $state(false)
  let tagsOpen = $state(true)

  // Options and the live count, refetched (debounced) as the draft changes.
  let seq = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  $effect(() => {
    const f = cleanReviewFilter($state.snapshot(draft) as ReviewFilter | null)
    clearTimeout(timer)
    const mine = ++seq
    timer = setTimeout(async () => {
      try {
        const o = await api.reviewOptions(deckId, f)
        if (mine === seq) {
          options = o
          error = ''
        }
      } catch (e) {
        if (mine === seq) error = errorText(e)
      }
    }, untrack(() => options) ? 150 : 0)
    return () => clearTimeout(timer)
  })

  const today = $derived(options ? options.counts.new + options.counts.learning + options.counts.review : null)
  const on = (key: keyof ReviewFilter, v: string) => ((draft?.[key] ?? []) as string[]).includes(v)
  // The word rows go when the picked types leave no words.
  const hasWords = $derived(!!options?.types.some((t) => t.value === 'word') && (!draft?.types?.length || draft.types.includes('word')))

  // The review follows at once, so there is nothing to wait for here; known
  // to be offline, the sheet stays with the draft.
  async function done() {
    const save = onsave(cleanReviewFilter($state.snapshot(draft) as ReviewFilter | null))
    if (status.online) return onclose()
    saving = true
    const ok = await save
    saving = false
    if (ok) onclose()
  }
</script>

<Sheet title="What to review" label="What to review in {deckName}" {onclose}>
  <p class="sub">{deckName} · {today === null ? (error ? 'counts need a connection' : '…') : `${today} ${today === 1 ? 'card' : 'cards'} today`}</p>
  {#if error && !options}
    <p class="note">{error}</p>
  {/if}
  {#if options}
    {#if options.types.length > 1 || draft?.types?.length}
      <ChoiceRow label="Cards" options={options.types.map((t) => ({ ...t, label: TYPE_NAMES[t.value] }))} on={(v) => on('types', v)} onpick={(v) => (draft = toggleIn(draft, 'types', v))} />
    {/if}
    {#if options.tags.length}
      <button type="button" class="toggle" aria-expanded={tagsOpen} onclick={() => (tagsOpen = !tagsOpen)}>
        <span>Tags{#if draft?.tags?.length} <b>{draft.tags.length}</b>{/if}</span>
        <span class="chev" class:on={tagsOpen}><Icon name="chevron" size={13} stroke={2.2} /></span>
      </button>
      {#if tagsOpen}
        <TagTree tags={options.tags} selected={draft?.tags ?? []} onchange={(tags) => (draft = { ...(draft ?? {}), tags })} />
      {/if}
    {/if}
    {#if hasWords && (options.pos.length > 1 || draft?.pos?.length)}
      <ChoiceRow label="Words: part of speech" options={options.pos.map((p) => ({ ...p, label: posChip(p.value) }))} on={(v) => on('pos', v)} onpick={(v) => (draft = toggleIn(draft, 'pos', v))} />
    {/if}
    {#if hasWords && (options.cefr.length || draft?.cefr?.length)}
      <ChoiceRow
        label="Words: level"
        options={CEFR_LEVELS.filter((c) => options!.cefr.some((x) => x.value === c) || on('cefr', c)).map((c) => ({ value: c, label: c }))}
        on={(v) => on('cefr', v)}
        onpick={(v) => (draft = toggleIn(draft, 'cefr', v))}
      />
    {/if}
    {#if hasWords && (options.directions.length > 1 || draft?.directions?.length)}
      <ChoiceRow label="Words: direction" options={options.directions.map((d) => ({ value: d.value, label: directionName(d.value, langs) }))} on={(v) => on('directions', v)} onpick={(v) => (draft = toggleIn(draft, 'directions', v))} />
    {/if}
    <p class="note">Picks in a row add up; tags and the rows narrow each other. Only what has cards is offered. Cards outside the filter wait and don't use the day's new cards.</p>
  {/if}
  {#snippet foot()}
    <button class="btn" onclick={() => (draft = null)} disabled={!draft}>Clear</button>
    <button class="btn" onclick={onclose}>Cancel</button>
    <button class="btn primary grow" onclick={done} disabled={saving}>{saving ? 'Saving…' : 'Done'}</button>
  {/snippet}
</Sheet>

<style>
  .sub {
    margin: 0 0 6px;
    font-size: 15px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    min-height: 44px;
    margin-top: 6px;
    padding: 0 2px;
    font-size: 13px;
    font-weight: 600;
    text-align: left;
    color: var(--muted);
  }
  .toggle b {
    margin-left: 4px;
    font: 600 11px/1 var(--mono);
    color: var(--accent);
    font-variant-numeric: tabular-nums;
  }
  .toggle .chev {
    display: inline-flex;
    color: var(--faint);
    transform: rotate(90deg);
    transition: transform var(--t-fast) var(--ease-out);
  }
  .toggle .chev.on {
    transform: rotate(-90deg);
  }
  .note {
    margin: 16px 2px 0;
    font-size: 13px;
    color: var(--faint);
  }
  .grow {
    flex: 1;
  }
</style>
