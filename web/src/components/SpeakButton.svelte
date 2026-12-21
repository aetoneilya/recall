<script lang="ts">
  import Icon from './Icon.svelte'
  import { canSay, say as sayAloud } from '../lib/say.ts'

  // Says a word aloud. Nothing at all where the device can't.
  let { term, lang = 'en', ipa = null }: { term: string; lang?: string; ipa?: string | null } = $props()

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
  <button type="button" class="speak" onclick={say} onmousedown={(e) => e.preventDefault()} aria-label="Listen to “{term}”" title="Listen">
    <Icon name="speaker" size={18} />
  </button>
{/if}

<style>
  /* A small mark inside a 44px touch target. */
  .speak {
    position: relative;
    flex: none;
    align-self: center;
    display: inline-flex;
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
  .speak:active {
    color: var(--accent);
    background: var(--accent-soft);
  }
</style>
