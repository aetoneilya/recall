<script lang="ts">
  import type { Snippet } from 'svelte'
  import { status } from '../lib/app.svelte.ts'
  import { back } from '../lib/router.svelte.ts'
  import Icon from './Icon.svelte'

  // Title row for nested screens. Inside Telegram the native BackButton
  // replaces ours. `onback`: a step back inside the screen itself.
  let { title, actions, onback = back }: { title: string; actions?: Snippet; onback?: () => void } = $props()
</script>

<div class="screen-title">
  {#if !status.telegram}
    <button class="icon-btn back" onclick={() => onback()} aria-label="Back"><Icon name="back" /></button>
  {/if}
  <h1 class="small">{title}</h1>
  {#if actions}{@render actions()}{/if}
</div>

<style>
  /* The arrow's 44px target reaches into the gutter and towards the title, so
     the two read as one line. */
  .back {
    margin: 0 -10px 0 -12px;
    color: var(--accent);
  }
  h1.small {
    font-size: 22px;
  }
</style>
