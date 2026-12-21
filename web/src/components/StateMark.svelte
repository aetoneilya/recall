<script lang="ts">
  import { STATE_NAMES, type DirState } from '../lib/wordFilter.ts'

  // How well a card is known, as a disc that fills up: a ring for new, half
  // for learning, full for known, three quarters once it is fading. Paused
  // or missing: a dash. The shape says it without the colour. An empty title:
  // the state is named right beside it.
  let { state, title }: { state: DirState | null; title?: string } = $props()

  const FILL: Partial<Record<DirState, number>> = { new: 0, learning: 0.5, known: 1, fading: 0.75 }
  const fill = $derived(state ? FILL[state] : undefined)
  // The pie: a stroke as wide as its radius, dashed to the share.
  const R = 2.5
  const LEN = 2 * Math.PI * R
</script>

<svg class="state-mark {state ?? 'none'}" width="13" height="13" viewBox="0 0 13 13" role={title === '' ? undefined : 'img'} aria-hidden={title === ''} aria-label={title ?? (state ? STATE_NAMES[state] : 'No card')}>
  {#if fill === undefined}
    <path d="M3.25 6.5h6.5" />
  {:else}
    <circle cx="6.5" cy="6.5" r="5" />
    {#if fill}<circle class="pie" cx="6.5" cy="6.5" r={R} stroke-dasharray="{fill * LEN} {LEN}" transform="rotate(-90 6.5 6.5)" />{/if}
  {/if}
</svg>

<style>
  svg {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    color: var(--c-suspended);
  }
  .pie {
    stroke-width: 5;
    stroke-linecap: butt;
  }
  .new {
    color: var(--c-new);
  }
  .learning {
    color: var(--c-learn);
  }
  .known,
  .fading {
    color: var(--c-review);
  }
</style>
