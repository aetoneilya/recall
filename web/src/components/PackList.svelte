<script lang="ts">
  import { untrack } from 'svelte'
  import { LEVEL_NAMES, type Level } from '../lib/onboarding.svelte.ts'
  import type { DeckWithCounts, PackInfo } from '../lib/types.ts'
  import Disclosure from './Disclosure.svelte'
  import Icon from './Icon.svelte'

  // Ready-made cards, added with one tap into the deck picked for each. The
  // starter word sets (one per level) come last, one compact row each.
  let {
    packs,
    decks,
    adding,
    unfolded = false,
    onadd,
  }: { packs: PackInfo[]; decks: DeckWithCounts[]; adding: string | null; unfolded?: boolean; onadd: (p: PackInfo, deckId?: string) => void } = $props()

  let open = $state(untrack(() => unfolded))

  const starters = $derived(packs.filter((p) => p.format === 'words'))
  const others = $derived(packs.filter((p) => p.format !== 'words'))
  const names = $derived([...others.map((p) => p.name), ...(starters.length ? ['Starter words'] : [])].join(', '))
  const done = (p: PackInfo) => p.added && !p.missing
  let into = $state<Record<string, string>>({})
</script>

{#snippet action(p: PackInfo)}
  {#if done(p)}
    <span class="added"><Icon name="check" size={16} stroke={2.2} /> Added</span>
  {:else}
    <button class="btn small" onclick={() => onadd(p, into[p.id])} disabled={adding === p.id} aria-label="Add {p.name}">
      {adding === p.id ? 'Adding…' : p.added ? `Add ${p.missing} new` : 'Add'}
    </button>
  {/if}
{/snippet}

<Disclosure label="Packs" sub={names} bind:open>
  {#each others as p (p.id)}
    <div class="row">
      <span class="grow">
        {p.name} <span class="muted">· {p.count.toLocaleString('en-US')} cards</span>
        {#if p.description}<span class="sub">{p.description}</span>{/if}
        {#if done(p)}
          <span class="sub">In “{p.deckName}”</span>
        {:else}
          <label class="sub">Into
            <select bind:value={() => into[p.id] ?? p.deckId ?? '', (v) => (into[p.id] = v)} aria-label="Deck for {p.name}">
              {#if !p.deckId}<option value="">New deck “{p.deckName}”</option>{/if}
              {#each decks as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
            </select>
          </label>
        {/if}
      </span>
      {@render action(p)}
    </div>
  {/each}
  {#each starters as p (p.id)}
    <div class="row">
      <span class="grow"><b>{p.level}</b> {p.level ? LEVEL_NAMES[p.level as Level] ?? '' : p.name} <span class="muted">· {p.count.toLocaleString('en-US')} words</span></span>
      {@render action(p)}
    </div>
  {/each}
  {#if starters.length}
    <p class="note">Starter words are the common ones of each level, most useful first. They go into “{starters[0]!.deckName}”, tagged Starter/&lt;level&gt;; words you already have are skipped.</p>
  {/if}
</Disclosure>

<style>
  .added {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 14px;
    font-weight: 500;
    color: var(--accent);
  }
  /* A 40px target, like every control. */
  select {
    width: auto;
    max-width: 60%;
    min-height: 40px;
    margin-left: 4px;
    padding: 0 30px 0 10px;
    font-size: 13px;
    background-position: right 10px center;
  }
  b {
    display: inline-block;
    min-width: 26px;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
  }
  .note {
    margin: 0;
    padding: 12px 16px 14px;
    font-size: 13px;
    line-height: 1.4;
    color: var(--muted);
    text-wrap: pretty;
  }
</style>
