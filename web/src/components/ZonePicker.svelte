<script lang="ts">
  import { allZones, searchZones, zoneLabel, zoneOffset } from '../lib/settings.ts'
  import Icon from './Icon.svelte'

  // Every time zone, found by city, region or offset. Lives inside a
  // disclosure, so the ~400 zones are listed only when it's opened.
  let { value, onpick }: { value: string; onpick: (zone: string) => void } = $props()

  const zones = allZones()
  let q = $state('')
  const hits = $derived(searchZones(zones, q))
</script>

<div class="zones">
  <div class="searchbox">
    <Icon name="search" size={18} />
    <!-- svelte-ignore a11y_autofocus -->
    <input autofocus type="search" bind:value={q} placeholder="City or region" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" aria-label="Search time zones" />
  </div>
  <div class="list" role="listbox" aria-label="Time zones">
    {#each hits as z (z)}
      <button class="zone" role="option" aria-selected={z === value} onclick={() => onpick(z)}>
        <span class="name">{zoneLabel(z)}</span>
        <span class="offset">{zoneOffset(z)}</span>
        <span class="tick">{#if z === value}<Icon name="check" size={18} stroke={2.2} />{/if}</span>
      </button>
    {:else}
      <p>No time zone matches “{q}”</p>
    {/each}
  </div>
</div>

<style>
  .zones {
    padding-top: 12px;
  }
  .searchbox {
    margin: 0 12px 6px;
  }
  .list {
    max-height: 288px;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding-bottom: 4px;
  }
  .zone {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 44px;
    padding: 8px 12px 8px 16px;
    text-align: left;
    font-size: 16px;
    transition: background-color var(--t-fast) ease;
  }
  .zone:active {
    background: var(--surface-2);
    transition-duration: 0ms;
  }
  .zone[aria-selected='true'] {
    color: var(--accent);
    font-weight: 600;
  }
  .name {
    flex: 1;
    min-width: 0;
  }
  .offset {
    flex: none;
    font-size: 14px;
    font-weight: 400;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .tick {
    flex: none;
    display: flex;
    width: 18px;
  }
  p {
    margin: 0;
    padding: 12px 16px 14px;
    font-size: 15px;
    color: var(--muted);
  }
</style>
