<script lang="ts">
  import type { Snippet } from 'svelte'
  import Icon from './Icon.svelte'
  import { canSay, say as sayAloud } from '../lib/say.ts'

  // Says a word aloud. With `children` (the transcription) the two are one
  // pill to tap; where there is no voice, just the children.
  let { term, lang = 'en', ipa = null, children }: { term: string; lang?: string; ipa?: string | null; children?: Snippet } = $props()

  const available = $derived(canSay())

  // The card around it flips on a tap, and a typed answer's field keeps the
  // keyboard: neither should notice this one.
  function say(e: Event) {
    e.stopPropagation()
    e.preventDefault()
    sayAloud({ term, lang, ipa })
  }
</script>

{#if available}
  <button type="button" class="speak" class:pill={!!children} onclick={say} onmousedown={(e) => e.preventDefault()} aria-label="Listen to “{term}”" title="Listen">
    <Icon name="speaker" size={18} />{@render children?.()}
  </button>
{:else}{@render children?.()}{/if}

<style>
  /* A small mark inside a 44px touch target. */
  .speak {
    position: relative;
    flex: none;
    align-self: center;
    display: inline-flex;
    align-items: center;
    padding: 3px;
    border-radius: 8px;
    color: var(--muted);
    transition:
      color var(--t-fast) ease,
      background-color var(--t-fast) ease;
  }
  .speak::after {
    content: '';
    position: absolute;
    inset: -10px;
  }
  .pill {
    gap: 6px;
    min-width: 0;
    max-width: 100%;
    min-height: 30px;
    padding: 4px 12px 4px 9px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--text) 4.5%, var(--surface));
  }
  .pill::after {
    inset: -7px -4px;
  }
  .speak:active {
    color: var(--accent);
    background: var(--accent-soft);
  }
</style>
