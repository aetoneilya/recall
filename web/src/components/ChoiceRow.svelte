<script lang="ts" generics="V extends string">
  import type { DirState } from '../lib/wordFilter.ts'
  import StateMark from './StateMark.svelte'

  // One row of a filter sheet: what it narrows by, then its options as chips
  // with how many cards each has.
  let {
    label,
    options,
    on,
    onpick,
  }: { label: string; options: { value: V; label: string; n?: number; state?: DirState }[]; on: (v: V) => boolean; onpick: (v: V) => void } = $props()
</script>

<div class="label">{label}</div>
<div class="chips" role="group" aria-label={label}>
  {#each options as o (o.value)}
    <button class:on={on(o.value)} aria-pressed={on(o.value)} onclick={() => onpick(o.value)}>
      {#if o.state}<StateMark state={o.state} title="" />{/if}{o.label}{#if o.n !== undefined}&nbsp;<b>{o.n}</b>{/if}
    </button>
  {/each}
</div>

<style>
  .label {
    margin: 16px 2px 8px;
    font-size: 13px;
    font-weight: 600;
    color: var(--muted);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 40px;
    padding: 0 12px;
    border-radius: var(--radius-s);
    border: 1px solid var(--border);
    font-size: 14px;
    font-weight: 500;
    color: var(--text);
    background: var(--surface);
    font-variant-numeric: tabular-nums;
    transition:
      background-color var(--t-fast) ease,
      border-color var(--t-fast) ease,
      color var(--t-fast) ease;
  }
  b {
    font: 600 12px/1 var(--mono);
    color: var(--faint);
  }
  .on {
    color: var(--accent-text);
    background: var(--accent);
    border-color: transparent;
  }
  .on b,
  .on :global(.state-mark) {
    color: inherit;
  }
</style>
