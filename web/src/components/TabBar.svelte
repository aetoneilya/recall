<script lang="ts">
  import { navigate, router, type Tab } from '../lib/router.svelte.ts'
  import { haptic } from '../lib/telegram.ts'
  import { reducedMotion } from '../lib/throw.ts'
  import Icon from './Icon.svelte'

  const tabs: { tab: Tab; path: string; label: string }[] = [
    { tab: 'review', path: '/', label: 'Review' },
    { tab: 'words', path: '/words', label: 'Cards' },
    { tab: 'progress', path: '/progress', label: 'Progress' },
    { tab: 'settings', path: '/settings', label: 'Settings' },
  ]

  function go(t: (typeof tabs)[number]) {
    // On it already: back to the top, as in any app with tabs.
    if (router.route.path === t.path) {
      document.querySelector('main .screen')?.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' })
      return
    }
    haptic.select()
    // Tabs replace history so Back never walks through tab switches.
    navigate(t.path, { replace: true })
  }
</script>

<nav class="tabs">
  {#each tabs as t (t.tab)}
    <button class:active={router.route.tab === t.tab} onclick={() => go(t)} aria-label={t.label}>
      <span class="icon">
        <Icon name={t.tab} size={24} />
      </span>
      <span class="label">{t.label}</span>
    </button>
  {/each}
</nav>

<style>
  .tabs {
    flex: none;
    display: flex;
    background: var(--surface);
    border-top: 1px solid var(--border);
    padding: 0 var(--sar) var(--sab) var(--sal);
  }
  button {
    position: relative;
    flex: 1;
    height: 52px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    color: var(--faint);
    transition: color var(--t-fast) ease;
  }
  button.active {
    color: var(--accent);
  }
  .icon {
    position: relative;
    display: flex;
    transition: transform var(--t-press) var(--ease-out);
  }
  button:active .icon {
    transform: scale(0.88);
  }
  .label {
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.005em;
  }
  button.active .label {
    font-weight: 600;
  }
  /* The keyboard is up: what's being typed and its buttons get the room. */
  @media (max-width: 899px) {
    :global(:root[data-keyboard]) .tabs {
      display: none;
    }
  }
  /* Wide enough for a rail: the height goes to the card, the tabs stand
     beside it. */
  @media (min-width: 900px) {
    .tabs {
      flex-direction: column;
      gap: 6px;
      width: calc(88px + var(--sal));
      padding: calc(var(--sat) + 12px) 0 0 var(--sal);
      border-top: 0;
      border-right: 1px solid var(--border);
    }
    button {
      flex: none;
      height: 60px;
      gap: 4px;
    }
  }
</style>
