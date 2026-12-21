<script lang="ts">
  import type { BandResult } from '../lib/types.ts'

  // Per 1000-rank band: the share the test says you know (bar) and the
  // share known in the app (tick). Like the line chart, the plot stretches
  // and its labels don't.
  let { bands }: { bands: BandResult[] } = $props()

  const bw = $derived(bands.length ? 100 / bands.length : 0)
  const y = (share: number) => 100 - Math.max(0, Math.min(1, share)) * 100
  const k = (n: number) => `${Math.round(n / 1000)}k`
</script>

<div role="img" aria-label="Share known per frequency band">
  <svg viewBox="0 0 100 100" preserveAspectRatio="none">
    {#each bands as b, i (b.from)}
      <rect x={i * bw + bw * 0.15} y={y(b.known)} width={bw * 0.7} height={100 - y(b.known)}><title>{k(b.from - 1)}–{k(b.to)}: {Math.round(b.known * 100)}% by the test</title></rect>
      {#if b.srs > 0}<path d="M{i * bw + bw * 0.05},{y(b.srs)}h{bw * 0.9}" />{/if}
    {/each}
  </svg>
  <div class="ax">
    {#each bands as b, i (b.from)}
      {#if i === 0}<span style="left: 0">{k(b.to)}</span>{:else if (i + 1) % 10 === 0}<span style="right: {100 - (i + 1) * bw}%">{k(b.to)}</span>{/if}
    {/each}
  </div>
</div>
<div class="legend">
  <span><i class="bar"></i>known by the test</span>
  <span><i class="tick"></i>known in the app</span>
</div>

<style>
  svg {
    display: block;
    width: 100%;
    height: 90px;
    border-top: 1px dashed var(--border);
    border-bottom: 1px solid var(--border);
  }
  rect {
    fill: color-mix(in srgb, var(--accent) 85%, var(--surface));
  }
  path {
    stroke: var(--text);
    stroke-width: 2;
    vector-effect: non-scaling-stroke;
  }
  .ax {
    position: relative;
    height: 20px;
    font-size: 12px;
    line-height: 20px;
    color: var(--faint);
  }
  .ax span {
    position: absolute;
  }
  .legend {
    display: flex;
    gap: 16px;
    margin-top: 8px;
    font-size: 13px;
    color: var(--muted);
  }
  .legend span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .bar {
    width: 10px;
    height: 10px;
    border-radius: 2px;
    background: var(--accent);
  }
  .tick {
    width: 12px;
    height: 2px;
    border-radius: 1px;
    background: var(--text);
  }
</style>
