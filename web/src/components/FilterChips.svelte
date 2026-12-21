<script lang="ts" generics="C extends { key: string; label: string }">
  import Icon from './Icon.svelte'

  // The filter that is on, as removable chips on one line that scrolls
  // sideways: a tap on a chip opens the filter, ✕ takes that pick off.
  let { chips, label, onopen, onremove, onclear }: { chips: C[]; label: string; onopen: () => void; onremove: (chip: C) => void; onclear: () => void } = $props()
</script>

<div class="fchips" role="group" aria-label={label}>
  {#each chips as c (c.key)}
    <span class="fchip">
      <button class="body" onclick={onopen}>{c.label}</button>
      <button class="x" onclick={() => onremove(c)} aria-label="Remove {c.label}"><Icon name="x" size={13} stroke={2.4} /></button>
    </span>
  {/each}
  {#if chips.length > 1}<button class="fchip clear" onclick={onclear}>Clear</button>{/if}
</div>

<style>
  /* Padded vertically so the chips' 44px hit areas fit inside the scroller,
     which clips; `--bleed`: how far it may reach into the side gutters (the
     focus ring needs 2px of it). */
  .fchips {
    flex: none;
    display: flex;
    align-items: center;
    gap: 6px;
    overflow-x: auto;
    overflow-y: hidden;
    overscroll-behavior: contain;
    touch-action: pan-x;
    scrollbar-width: none;
    margin: 0 calc(-1 * var(--bleed, 2px));
    padding: 7px var(--bleed, 2px);
  }
  .fchips::-webkit-scrollbar {
    display: none;
  }
  .fchip {
    position: relative;
    flex: none;
    display: inline-flex;
    align-items: center;
    height: 30px;
    border-radius: var(--radius-s);
    color: var(--accent);
    background: var(--accent-soft);
    box-shadow: inset 0 0 0 1px var(--accent-ring);
    font-size: 13px;
    font-weight: 500;
    white-space: nowrap;
  }
  .body {
    position: relative;
    height: 100%;
    padding: 0 4px 0 11px;
    color: inherit;
    font: inherit;
  }
  .x {
    position: relative;
    height: 100%;
    padding: 0 10px 0 5px;
    display: flex;
    align-items: center;
    color: inherit;
  }
  .body::after,
  .x::after,
  .clear::after {
    content: '';
    position: absolute;
    inset: -7px 0;
  }
  .x::after {
    inset: -7px -6px;
  }
  .clear {
    padding: 0 11px;
    color: var(--muted);
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--border);
  }
</style>
