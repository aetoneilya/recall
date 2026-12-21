<script lang="ts">
  import { CEFR_LEVELS } from '@recall/core'
  import { countLine, type Facets, type LibraryFilter } from '../lib/library.ts'
  import { posChip } from '../lib/reviewFilter.ts'
  import { DIR_STATES, STATE_NAMES } from '../lib/wordFilter.ts'
  import ChoiceRow from './ChoiceRow.svelte'
  import Sheet from './Sheet.svelte'
  import TagTree from './TagTree.svelte'

  // What the Cards tab shows of the deck: state, for words part of speech and
  // level, dropped cards, tags. It filters the list behind it as you pick, so
  // there is nothing to save. One pick per row; tags narrow each other.
  let {
    filter: f,
    facets,
    words,
    count,
    onchange,
    onclear,
    onclose,
  }: {
    filter: LibraryFilter
    facets: Facets
    // Only words are listed: their part of speech and level are on offer.
    words: boolean
    count: number
    onchange: (patch: Partial<LibraryFilter>) => void
    onclear: () => void
    onclose: () => void
  } = $props()

  const states = $derived(([...DIR_STATES, 'off'] as const).flatMap((s) => facets.states.filter((x) => x.value === s)).map((x) => ({ value: x.value, label: STATE_NAMES[x.value], n: x.n, state: x.value })))
  const pos = $derived(facets.pos.map((x) => ({ value: x.value, label: posChip(x.value), n: x.n })))
  const cefr = $derived(CEFR_LEVELS.flatMap((c) => facets.cefr.filter((x) => x.value === c)).map((x) => ({ value: x.value, label: x.value, n: x.n })))
  const status = $derived(f.status === 'active' ? '' : f.status)
  const STATUSES = [
    { value: '', label: 'Active' },
    { value: 'rejected', label: 'Dropped' },
    { value: 'all', label: 'Both' },
  ] as const
  const active = $derived(!!(f.state || f.pos || f.cefr || status || f.tags.length))
</script>

<Sheet title="Filter cards" {onclose}>
  {#if states.length}
    <ChoiceRow label="State" options={states} on={(v) => f.state === v} onpick={(v) => onchange({ state: f.state === v ? '' : v })} />
  {/if}
  {#if words && pos.length}
    <ChoiceRow label="Part of speech" options={pos} on={(v) => f.pos === v} onpick={(v) => onchange({ pos: f.pos === v ? '' : v })} />
  {/if}
  {#if words && cefr.length}
    <ChoiceRow label="Level" options={cefr} on={(v) => f.cefr === v} onpick={(v) => onchange({ cefr: f.cefr === v ? '' : v })} />
  {/if}
  {#if facets.tags.length}
    <div class="label">Tags</div>
    <TagTree tags={facets.tags} selected={f.tags} onchange={(tags) => onchange({ tags })} />
  {/if}
  <div class="label">Status</div>
  <div class="seg" role="radiogroup" aria-label="Status">
    {#each STATUSES as s (s.value)}
      <button role="radio" aria-checked={status === s.value} class:on={status === s.value} onclick={() => onchange({ status: s.value })}>{s.label}</button>
    {/each}
  </div>
  <div class="actions">
    <button class="btn" onclick={onclear} disabled={!active}>Clear</button>
    <button class="btn primary grow" onclick={onclose}>{count ? `Show ${countLine(count, count)}` : 'No cards fit'}</button>
  </div>
</Sheet>

<style>
  .label {
    margin: 16px 2px 8px;
    font-size: 13px;
    font-weight: 600;
    color: var(--muted);
  }
  .actions {
    display: flex;
    gap: 8px;
    margin-top: 20px;
  }
  .grow {
    flex: 1;
  }
</style>
