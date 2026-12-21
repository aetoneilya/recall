<script lang="ts">
  import type { ReviewLog } from '@recall/core'
  import { cardLines, RATING_NAMES } from '../lib/cardText.ts'
  import { shortDate } from '../lib/settings.ts'
  import type { CardSummary } from '../lib/types.ts'
  import { dirState } from '../lib/wordFilter.ts'
  import Icon from './Icon.svelte'
  import StateMark from './StateMark.svelte'

  // One card in an editor: how well it is known, when it comes back, its last
  // ratings (`logs`, newest first), and putting it aside. `name` and `does`:
  // which card, where a word has two.
  let {
    card,
    logs,
    name,
    does,
    onsuspend,
  }: { card: CardSummary; logs: ReviewLog[]; name?: string; does?: string; onsuspend: () => void } = $props()

  const text = $derived(cardLines(card))
  const recent = $derived(logs.slice(0, 14).reverse())
</script>

<div class="row">
  <div class="grow">
    <div class="name">
      <StateMark state={dirState(card)} title="" />
      <span>{#if name}{name} <span class="muted">{does}</span>{:else}{text.line}{/if}</span>
    </div>
    {#if name}<div class="sub">{text.line}</div>{/if}
    {#if text.detail}<div class="sub">{text.detail}</div>{/if}
    {#if recent.length}
      <div class="ratings" role="img" aria-label="Last ratings: {recent.map((l) => RATING_NAMES[l.rating]).join(', ')}">
        {#each recent as l (l.id)}<i class="r{l.rating}" title="{RATING_NAMES[l.rating]} · {shortDate(l.reviewedAt)}"></i>{/each}
      </div>
    {/if}
  </div>
  <button class="btn small" onclick={onsuspend} aria-label="{card.suspended ? 'Resume' : 'Suspend'} {name ?? 'this card'}">
    <Icon name={card.suspended ? 'play' : 'pause'} size={16} stroke={2} />
    {card.suspended ? 'Resume' : 'Suspend'}
  </button>
</div>

<style>
  .row {
    align-items: flex-start;
  }
  /* A single line stays level with the button. */
  .grow {
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-height: 40px;
  }
  .name {
    display: flex;
    gap: 10px;
    line-height: 1.35;
  }
  .name :global(.state-mark) {
    margin-top: 5px;
  }
  .name .muted {
    font-size: 15px;
  }
  /* Under the text, past the mark. */
  .sub,
  .ratings {
    margin-left: 23px;
  }
  .sub {
    font-variant-numeric: tabular-nums;
  }
  /* The better the rating, the taller the bar. */
  .ratings {
    display: flex;
    align-items: flex-end;
    gap: 3px;
    height: 14px;
    margin-top: 8px;
    margin-bottom: 2px;
  }
  .ratings i {
    width: 6px;
    border-radius: 2px;
  }
  .r1 {
    height: 5px;
    background: var(--again);
  }
  .r2 {
    height: 8px;
    background: var(--hard);
  }
  .r3 {
    height: 11px;
    background: var(--good);
  }
  .r4 {
    height: 14px;
    background: var(--easy);
  }
</style>
