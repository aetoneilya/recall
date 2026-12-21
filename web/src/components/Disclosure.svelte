<script lang="ts">
  import type { Snippet } from 'svelte'
  import Icon from './Icon.svelte'

  // A list row that opens what's under it, in place: things to look up or
  // set once, out of the way of the daily ones. `value` at the right says
  // something while it's closed. Goes into a .group; what's inside mounts
  // when it opens: rows, or with `prose` a few lines of text.
  let {
    label,
    sub,
    value,
    prose = false,
    open = $bindable(false),
    children,
  }: { label: string; sub?: string; value?: string; prose?: boolean; open?: boolean; children: Snippet } = $props()
</script>

<button class="row" aria-expanded={open} onclick={() => (open = !open)}>
  <span class="grow">{label}{#if sub}<span class="sub">{sub}</span>{/if}</span>
  {#if value}<span class="value">{value}</span>{/if}
  <span class="chev" class:open><Icon name="chevron" size={16} stroke={2} /></span>
</button>
{#if open}
  <div class={['body', prose ? 'prose' : 'rows']}>{@render children()}</div>
{/if}

<style>
  /* Open, it heads what it opened. */
  .row[aria-expanded='true'] {
    font-weight: 600;
  }
  .sub,
  .value {
    font-weight: 400;
  }
  .chev {
    flex: none;
    display: flex;
    color: var(--faint);
    transform: rotate(90deg);
    transition: transform var(--t-fast) var(--ease-out);
  }
  .chev.open {
    transform: rotate(-90deg);
  }
  .body {
    animation: rise-sm var(--t-fast) var(--ease-out);
  }
  .prose {
    padding: 0 16px 14px;
    font-size: 14px;
    line-height: 1.45;
    color: var(--muted);
    text-wrap: pretty;
  }
  /* Text belongs to its row: no separator between them. */
  .prose::before {
    display: none;
  }
  .prose :global(p) {
    margin: 0;
  }
  .prose :global(p + p) {
    margin-top: 8px;
  }
  .prose :global(b) {
    font-weight: 600;
    color: var(--text);
    font-variant-numeric: tabular-nums;
  }
</style>
