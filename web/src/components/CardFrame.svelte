<script lang="ts">
  import type { Snippet } from 'svelte'

  // What every study card is drawn on: one line of context (the kind of card,
  // where it is from), the corner buttons once it is revealed, and a body
  // that scrolls on its own.
  // `lead`: the share of the card's height left empty above the content. It
  // never gives way, so the question stays where it is when the answer
  // appears under it (the No-Jump rule); a long answer scrolls instead.
  let {
    revealed,
    lead,
    fresh = false,
    body = $bindable(),
    context,
    corner,
    children,
  }: {
    revealed: boolean
    lead: number
    // Never studied: marked "New".
    fresh?: boolean
    body?: HTMLElement
    context: Snippet
    corner?: Snippet
    children: Snippet
  } = $props()
</script>

<article class="card" class:revealed style="--lead: {lead * 100}cqh">
  <div class="context">
    {@render context()}
    {#if fresh}<span class="new">New</span>{/if}
  </div>
  {@render corner?.()}
  <div class="body" bind:this={body}>{@render children()}</div>
</article>

<style>
  .card {
    /* The lead is measured from the card, not from the body, which gives a
       strip to the gesture legend. */
    container-type: size;
    position: relative;
    height: 100%;
    display: flex;
    flex-direction: column;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    overflow: hidden;
  }
  /* One line, level with the corner buttons, with room for them on the right,
     so nothing shifts on reveal. What doesn't fit is cut, never wrapped. */
  .context {
    flex: none;
    display: flex;
    align-items: center;
    gap: 6px;
    height: 48px;
    padding: 0 94px 0 var(--ctx-left, 18px);
    font-size: 13px;
    line-height: 18px;
    white-space: nowrap;
    color: var(--muted);
    transition: padding-left var(--t-fast) var(--ease-out);
  }
  .new {
    flex: none;
    margin-left: 2px;
    padding: 2px 7px;
    border-radius: 5px;
    font-size: 11.5px;
    font-weight: 600;
    line-height: 1.25;
    color: var(--c-new);
    background: color-mix(in srgb, var(--c-new) 12%, var(--surface));
  }
  .body {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
    display: flex;
    flex-direction: column;
    padding: 8px 22px 44px;
  }
  .body::before {
    content: '';
    flex: 0 0 var(--lead);
  }
</style>
