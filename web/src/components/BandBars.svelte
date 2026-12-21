<script lang="ts">
  import { bandRows } from '../lib/progress.ts'
  import type { Dashboard } from '../lib/types.ts'

  // Frequency coverage: per rank band, words in the app (light) and known
  // (solid), scaled to the fullest band.
  let { bands }: { bands: Dashboard['coverage'] } = $props()

  const rows = $derived(bandRows(bands))
  const max = $derived(Math.max(1, ...bands.map((b) => b.words)))
</script>

<div class="bands" role="table" aria-label="Words in the app and known, by frequency band">
  {#each rows as b (b.from)}
    <div class="band" role="row">
      <span class="name" role="rowheader" title="Ranks {b.from.toLocaleString('en-US')}–{b.to.toLocaleString('en-US')}">{b.name}</span>
      <span class="track" role="cell">
        <span class="app" style="width: {(b.words / max) * 100}%"></span>
        <span class="known" style="width: {(b.known / max) * 100}%"></span>
      </span>
      <span class="nums" role="cell">{#if b.words}<b>{b.known}</b> of {b.words}{:else}none{/if}</span>
    </div>
  {/each}
</div>

<style>
  .bands {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .band {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 14px;
    font-variant-numeric: tabular-nums;
  }
  .name {
    width: 54px;
    white-space: nowrap;
  }
  .track {
    position: relative;
    flex: 1;
    height: 8px;
    border-radius: 4px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .track span {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    border-radius: 4px;
  }
  .app {
    background: color-mix(in srgb, var(--accent) 30%, var(--surface-2));
  }
  .known {
    background: var(--accent);
  }
  .nums {
    min-width: 62px;
    text-align: right;
    color: var(--muted);
  }
  .nums b {
    color: var(--text);
    font-weight: 600;
  }
</style>
