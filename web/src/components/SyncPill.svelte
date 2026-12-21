<script lang="ts">
  import { status } from '../lib/app.svelte.ts'
  import { showToast } from '../lib/toast.svelte.ts'
  import Icon from './Icon.svelte'

  // Offline, or uploads that keep failing. `compact`: beside a card's counts
  // a phone has room for the icon and the number only; a tap says the rest.
  let { compact = false }: { compact?: boolean } = $props()

  // Ratings normally upload within seconds, so pending alone isn't news.
  const pending = $derived(status.pending + status.pendingWords)
  const visible = $derived(!status.online || (pending > 0 && status.syncFailed))
  const changes = $derived(`${pending} ${pending === 1 ? 'change' : 'changes'}`)
  const meaning = $derived(
    status.online
      ? `${changes} not uploaded yet — trying again`
      : pending
        ? `Offline — ${changes} kept on this device until you're back`
        : "Offline — today's cards are on this device",
  )
</script>

{#if visible}
  <button class="pill" class:compact onclick={() => showToast(meaning)} onmousedown={(e) => e.preventDefault()} aria-label={meaning}>
    {#if !status.online}
      <Icon name="offline" size={15} stroke={2} />
      <span class="word">offline{#if pending}&nbsp;·{/if}</span>
    {:else}
      <span class="dot" class:spin={status.syncing}></span>
    {/if}
    {#if pending}<b>{pending}</b><span class="word">pending</span>{/if}
  </button>
{/if}

<style>
  .pill {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 26px;
    padding: 0 9px;
    border-radius: 13px;
    font-size: 12.5px;
    font-weight: 500;
    color: var(--muted);
    background: var(--surface-2);
    white-space: nowrap;
    flex: none;
    animation: fade-in var(--t-base) ease;
  }
  /* 26px to see, 44px to hit. */
  .pill::after {
    content: '';
    position: absolute;
    inset: -9px -3px;
  }
  .pill:active {
    background: var(--border-strong);
  }
  .pill :global(svg) {
    flex: none;
  }
  .pill b {
    font: 600 12.5px/1 var(--mono);
    font-variant-numeric: tabular-nums;
  }
  @media (max-width: 480px) {
    .compact {
      padding: 0 7px;
    }
    .compact .word {
      display: none;
    }
  }
  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    /* Not a rating hue: pending is just pending. */
    background: var(--muted);
  }
  .dot.spin {
    animation: pulse 0.9s ease-in-out infinite alternate;
  }
  @keyframes pulse {
    to {
      opacity: 0.3;
    }
  }
</style>
