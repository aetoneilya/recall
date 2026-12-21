// What the Progress tab makes of the dashboard's numbers.
import type { ActivityDay, Dashboard } from './types.ts'
import type { DirState } from './wordFilter.ts'

// Known words now against about 30 days ago (the points are weekly); null
// until there is a month to compare.
export function monthChange(growth: Dashboard['growth']): number | null {
  return growth.length > 4 ? growth.at(-1)!.known - growth.at(-5)!.known : null
}

export const signed = (n: number): string => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n).toLocaleString('en-US')}`

// "3 h 17 min", never broken between lines.
export function duration(ms: number): string {
  const min = Math.round(ms / 60000)
  const h = Math.floor(min / 60)
  return [...(h ? [`${h} h`] : []), ...(min % 60 || !h ? [`${min % 60} min`] : [])].join(' ').replaceAll(' ', '\u00a0')
}

export interface StateRow {
  state: Exclude<DirState, 'off'>
  forward: number
  reverse: number
}

// The cards of both directions by state, one row per state; suspended only
// when there are any.
export function stateRows(d: Dashboard['counts']['directions']): StateRow[] {
  return (['new', 'learning', 'known', 'fading', 'suspended'] as const)
    .map((state) => ({ state, forward: d.forward[state], reverse: d.reverse[state] }))
    .filter((r) => r.state !== 'suspended' || r.forward + r.reverse > 0)
}

type Band = Dashboard['coverage'][number]

const k = (n: number) => String(Math.round(n / 1000))

// Frequency bands by name ("Top 1k", "1–2k"), down to the rarest one that
// has words: the empty ones after it say nothing.
export function bandRows(bands: Band[]): (Band & { name: string })[] {
  const last = Math.max(-1, ...bands.map((b, i) => (b.words ? i : -1)))
  return bands.slice(0, last + 1).map((b) => ({ ...b, name: b.from === 1 ? `Top ${k(b.to)}k` : `${k(b.from)}–${k(b.to)}k` }))
}

// Monday = 0.
export const weekday = (day: string): number => (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7

// The heatmap's month names, each over the week its month starts in (weeks
// are columns, from the first day's). A month cut short by either end of the
// range goes without, where its name wouldn't fit.
export function monthMarks(days: ActivityDay[]): { col: number; name: string }[] {
  if (!days.length) return []
  const offset = weekday(days[0]!.day)
  const cols = Math.ceil((offset + days.length) / 7)
  const marks = days.flatMap((d, i) =>
    i === 0 || d.day.endsWith('-01') ? [{ col: Math.floor((offset + i) / 7), name: new Date(`${d.day}T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }) }] : [],
  )
  return marks.filter((m, i) => (marks[i + 1]?.col ?? cols) - m.col >= 2)
}
