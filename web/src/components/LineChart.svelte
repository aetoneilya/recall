<script lang="ts">
  // One series over time: a line with a soft area under it, the latest value
  // marked. The plot stretches to the width there is; the line, the dot and
  // the labels keep their size.
  let { data, label }: { data: { date: string; value: number }[]; label: string } = $props()

  const max = $derived(Math.max(1, ...data.map((d) => d.value)))
  const x = (i: number) => (data.length > 1 ? (i / (data.length - 1)) * 100 : 50)
  const y = (v: number) => (1 - v / max) * 100
  const line = $derived(data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(2)},${y(d.value).toFixed(2)}`).join(''))
  const area = $derived(data.length ? `${line}L${x(data.length - 1)},100L${x(0)},100Z` : '')
  const last = $derived(data.at(-1))
  const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
</script>

<div class="chart" role="img" aria-label={label}>
  <span class="ax">{max.toLocaleString('en-US')}</span>
  <div class="plot">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none">
      <path class="area" d={area} />
      <path class="line" d={line} />
    </svg>
    {#if last}<i style="left: {x(data.length - 1)}%; top: {y(last.value)}%"></i>{/if}
  </div>
  {#if last}<div class="ax dates"><span>{day(data[0]!.date)}</span><span>{day(last.date)}</span></div>{/if}
</div>

<style>
  .chart {
    /* The dot at the last value sits on the plot's edge. */
    padding-right: 4px;
  }
  .plot {
    position: relative;
    height: 96px;
    border-top: 1px dashed var(--border);
    border-bottom: 1px solid var(--border);
  }
  svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .area {
    fill: var(--accent-soft);
  }
  .line {
    fill: none;
    stroke: var(--accent);
    stroke-width: 2;
    stroke-linejoin: round;
    stroke-linecap: round;
    vector-effect: non-scaling-stroke;
  }
  i {
    position: absolute;
    width: 9px;
    height: 9px;
    margin: -4.5px;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 0 2px var(--surface);
  }
  .ax {
    display: block;
    font-size: 12px;
    line-height: 1.5;
    color: var(--faint);
    font-variant-numeric: tabular-nums;
  }
  .dates {
    display: flex;
    justify-content: space-between;
    margin-top: 3px;
  }
</style>
