<script lang="ts">
  import Icon from './Icon.svelte'
  import { canSpeak, speak } from '../lib/speech.ts'

  // Says a word aloud. Nothing at all where the device can't.
  let { term, lang = 'en' }: { term: string; lang?: string } = $props()

  const available = canSpeak()

  // The card around it flips on a tap, and a typed answer's field keeps the
  // keyboard: neither should notice this one.
  function say(e: Event) {
    e.stopPropagation()
    e.preventDefault()
    speak(term, lang)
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
