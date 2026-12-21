<script lang="ts">
  import { monthMarks, weekday } from '../lib/progress.ts'
  import type { ActivityDay } from '../lib/types.ts'

  // Study days as a calendar: weeks are columns, Monday on top, months named
  // over the week they start in. Intensity in the accent, four steps relative
  // to the busiest day. The cells are squares on a phone; in a wide column
  // they only grow sideways.
  let { days }: { days: ActivityDay[] } = $props()

  const offset = $derived(days.length ? weekday(days[0]!.day) : 0)
  const cols = $derived(Math.ceil((offset + days.length) / 7))
  const max = $derived(Math.max(1, ...days.map((d) => d.reviews)))
  const level = (n: number) => (n <= 0 ? 0 : Math.min(4, Math.ceil((n / max) * 4)))
  const active = $derived(days.filter((d) => d.reviews > 0).length)
  const label = (d: ActivityDay) =>
    `${new Date(`${d.day}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}: ${d.reviews} ${d.reviews === 1 ? 'review' : 'reviews'}`
</script>

<div class="map" style="--cols: {cols}" role="img" aria-label="Reviews per day over {Math.round(days.length / 7)} weeks: {active} active {active === 1 ? 'day' : 'days'}">
  {#each monthMarks(days) as m (m.col)}<span style="grid-column: {m.col + 1} / span 3">{m.name}</span>{/each}
  {#each days as d, i (d.day)}
    {@const k = offset + i}
    <i class="l{level(d.reviews)}" class:today={i === days.length - 1} style="grid-area: {(k % 7) + 2} / {Math.floor(k / 7) + 1}" title={label(d)}></i>
  {/each}
</div>

<style>
  .map {
    display: grid;
    grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
    gap: 2px;
  }
  span {
    grid-row: 1;
    font-size: 11px;
    line-height: 15px;
    color: var(--faint);
    white-space: nowrap;
  }
  i {
    justify-self: stretch;
    aspect-ratio: 1;
    max-height: 14px;
    border-radius: 2px;
    background: var(--surface-2);
  }
  .l1 {
    background: color-mix(in srgb, var(--accent) 30%, var(--surface-2));
  }
  .l2 {
    background: color-mix(in srgb, var(--accent) 55%, var(--surface-2));
  }
  .l3 {
    background: color-mix(in srgb, var(--accent) 78%, var(--surface-2));
  }
  .l4 {
    background: var(--accent);
  }
  .today {
    box-shadow: 0 0 0 1px var(--text);
  }
</style>
