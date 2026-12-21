<script lang="ts">
  import type { Direction } from '@recall/core'
  import BandBars from '../components/BandBars.svelte'
  import Disclosure from '../components/Disclosure.svelte'
  import Heatmap from '../components/Heatmap.svelte'
  import Icon from '../components/Icon.svelte'
  import LineChart from '../components/LineChart.svelte'
  import ScaleLadder from '../components/ScaleLadder.svelte'
  import StateMark from '../components/StateMark.svelte'
  import { api, kv } from '../lib/app.svelte.ts'
  import { getDecks } from '../lib/decks.ts'
  import { duration, monthChange, signed, stateRows } from '../lib/progress.ts'
  import { session } from '../lib/review.svelte.ts'
  import { navigate } from '../lib/router.svelte.ts'
  import { errorText } from '../lib/toast.svelte.ts'
  import type { Dashboard, DeckWithCounts } from '../lib/types.ts'
  import { STATE_NAMES } from '../lib/wordFilter.ts'

  let data = $state.raw<Dashboard | null>(null)
  let error = $state('')
  let loading = $state(false)

  // The last dashboard paints at once (and offline); the fresh one replaces it.
  void kv
    .get<Dashboard>('dashboard')
    .then((d) => {
      if (d && !data) data = d
    })
    .catch(() => {})

  async function load() {
    loading = true
    try {
      const d = await api.dashboard()
      data = d
      error = ''
      void kv.set('dashboard', d)
    } catch (e) {
      error = errorText(e)
    } finally {
      loading = false
    }
  }
  void load()

  // Every deck, a small block of its own: from the review session's cached
  // copy (offline too), refreshed on each visit.
  let decks = $state.raw<DeckWithCounts[]>((Object.values(session.decks) as DeckWithCounts[]).filter((d) => d.counts))
  void getDecks(true)
    .then((ds) => (decks = ds))
    .catch(() => {})
  // What the deck has left today, as the review's own switcher counts it (under
  // its filter): the row leads there.
  const left = (d: DeckWithCounts) => session.choices.find((c) => c.id === d.id)?.left ?? d.counts.due + d.counts.new
  function review(id: string) {
    session.selectDeck(id)
    navigate('/', { replace: true })
  }

  const fmt = (n: number) => Math.round(n).toLocaleString('en-US')
  const pct = (r: number | null) => (r === null ? '–' : `${Math.round(r * 100)}%`)
  function dateText(iso: string) {
    const d = new Date(iso)
    const sameYear = d.getFullYear() === new Date().getFullYear()
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
  }

  const v = $derived(data?.vocabulary)
  const cur = $derived(v?.current ?? null)
  const lang = $derived({ t: (data?.deck.targetLang ?? 'en').toUpperCase(), n: (data?.deck.nativeLang ?? 'ru').toUpperCase() })
  const dirs = $derived<{ d: Direction; name: string; verb: string }[]>([
    { d: 'forward', name: `${lang.t} → ${lang.n}`, verb: 'recognise' },
    { d: 'reverse', name: `${lang.n} → ${lang.t}`, verb: 'recall' },
  ])
  const change = $derived(monthChange(data?.growth ?? []))
  const growth = $derived((data?.growth ?? []).map((g) => ({ date: g.date, value: g.known })))
  const activeDays = $derived((data?.activity.days ?? []).filter((d) => d.reviews > 0).length)
  const history = $derived([...(v?.history ?? [])].reverse())
  const stats = $derived(
    data
      ? [
          { n: data.counts.words.active, label: data.counts.words.active === 1 ? 'word' : 'words' },
          { n: data.counts.known, label: 'known' },
          { n: data.counts.mastered, label: 'mastered' },
        ]
      : [],
  )
</script>

<div class="screen">
  <div class="screen-title"><h1>Progress</h1></div>

  {#if !data && error}
    <div class="empty">
      <Icon name="offline" size={40} stroke={1.4} />
      <p><strong>Couldn't load your progress</strong>{error}</p>
      <button class="btn" onclick={load} disabled={loading}><Icon name="refresh" size={18} /> Try again</button>
    </div>
  {:else if !data}
    <div class="group" aria-label="Loading">
      <div class="hero">
        <span class="skel" style="width: 55%; height: 44px; border-radius: 10px"></span>
        <span class="skel" style="width: 35%; margin-top: 12px"></span>
        <span class="skel" style="width: 100%; margin-top: 18px; height: 6px"></span>
      </div>
      <div class="row"><span class="skel" style="width: 48%"></span></div>
    </div>
    <div class="panel" style="margin-top: 48px"><span class="skel" style="height: 124px; border-radius: 8px"></span></div>
    <div class="panel" style="margin-top: 48px"><span class="skel" style="height: 180px; border-radius: 8px"></span></div>
  {:else}
    <!-- The estimate and where it puts you; how it is worked out folds away. -->
    <div class="group">
      <div class="hero">
        {#if cur}
          <div class="big"><span class="approx">≈</span>{fmt(cur.adjusted)}</div>
          <div class="what">English words you know{#if change}<span class="change" class:up={change > 0}>{signed(change)} in 30 days</span>{/if}</div>
          <div class="levels">
            {#if cur.cefr.level}<span class="cefr">{cur.cefr.level.id}</span>{:else}<span class="cefr dim">pre-A1</span>{/if}
            {#if cur.cefr.next}
              {@const lo = cur.cefr.level?.size ?? 0}
              {@const fill = Math.min(1, Math.max(0.04, (cur.adjusted - lo) / Math.max(1, cur.cefr.next.size - lo)))}
              <div class="bar" aria-hidden="true"><i style="width: {fill * 100}%"></i></div>
              <span class="next">{cur.cefr.next.id} at {fmt(cur.cefr.next.size)}</span>
            {:else}
              <span class="next">top of the learner scale</span>
            {/if}
          </div>
        {:else}
          <div class="what">Vocabulary size needs the frequency list on the server.</div>
        {/if}
      </div>
      {#if v?.available.test}
        <button class="row test" onclick={() => navigate('/test')}>
          {#if v.latestTest}
            <span class="grow">Retake the test</span>
            <span class="value">{dateText(v.latestTest.completedAt)}</span>
          {:else}
            <span class="grow"><b>Take the 3-minute test</b><span class="sub">Counts what you knew before the app too</span></span>
          {/if}
          <Icon name="chevron" size={16} stroke={2} />
        </button>
      {/if}
      {#if cur}
        <Disclosure label="How it's counted" prose>
          <p>Base words you know among the 30,000 most frequent in English, from {cur.basis === 'app' ? 'the words known in the app only' : 'your last test and the words known in the app'}.</p>
          <p>The way native speakers are tested, on a longer list with rarer words, it would be about <b>{fmt(cur.nativeEquivalent.value)}</b>. That comparison is approximate.</p>
          <p><b>Known</b>: a word you'd remember today, 9 times out of 10. <b>Mastered</b>: one that holds for three weeks and longer, both ways.</p>
        </Disclosure>
      {/if}
    </div>

    <div class="section-label">Activity · {Math.round(data.activity.days.length / 7)} weeks</div>
    <div class="panel">
      {#if data.activity.streak.longest}
        <div class="headline">
          <span><b>{data.activity.streak.current}</b> {data.activity.streak.current === 1 ? 'day' : 'days'} in a row</span>
          <span class="aside">longest {data.activity.streak.longest}</span>
        </div>
      {/if}
      <Heatmap days={data.activity.days} />
      <p class="foot">{#if activeDays}{activeDays} active {activeDays === 1 ? 'day' : 'days'} · {fmt(data.activity.totals.reviews)} reviews · {duration(data.activity.totals.timeMs)}{:else}Every day you review fills a square.{/if}</p>
    </div>

    {#if decks.length > 1}
      <div class="section-label">Decks</div>
      <div class="group">
        {#each decks as d (d.id)}
          {@const c = d.counts}
          {@const shown = c.total - c.dropped}
          <button class="row deck" onclick={() => review(d.id)}>
            <span>{d.name}<span class="sub">{fmt(c.known)} of {fmt(shown)} {shown === 1 ? 'card' : 'cards'} known</span></span>
            <span class="today"><b>{fmt(left(d))}</b> today</span>
            <Icon name="chevron" size={16} />
            <span class="bar" aria-hidden="true"><i style="width: {shown ? (c.known / shown) * 100 : 0}%"></i></span>
          </button>
        {/each}
      </div>
    {/if}

    <div class="section-label">Words in the app</div>
    <div class="panel">
      <div class="stats">
        {#each stats as s (s.label)}<span><b>{fmt(s.n)}</b>{s.label}</span>{/each}
      </div>
      {#if growth.length > 1 && growth.some((g) => g.value)}
        {@const first = growth[0]!}
        {@const last = growth.at(-1)!}
        <div class="caption"><span>Known, week by week</span><span>{signed(last.value - first.value)} since {dateText(first.date)}</span></div>
        <LineChart data={growth} label="Known words per week over the last {growth.length} weeks: from {first.value} to {last.value}" />
      {/if}
    </div>

    <div class="section-label">By direction</div>
    <div class="panel">
      <table>
        <thead>
          <tr>
            <td></td>
            {#each dirs as x (x.d)}<th scope="col" class:off={!data.counts.directions[x.d].enabled}>{x.name}<span class="sub">{data.counts.directions[x.d].enabled ? x.verb : 'off'}</span></th>{/each}
          </tr>
        </thead>
        <tbody>
          <!-- The rows' shares at a glance. -->
          <tr aria-hidden="true">
            <td></td>
            {#each dirs as x (x.d)}
              {@const c = data.counts.directions[x.d]}
              <td>
                <span class="stack" class:off={!c.enabled}>
                  {#if c.new}<i class="s-new" style="flex: {c.new}"></i>{/if}
                  {#if c.learning}<i class="s-learn" style="flex: {c.learning}"></i>{/if}
                  {#if c.known}<i class="s-known" style="flex: {c.known}"></i>{/if}
                  {#if c.fading}<i class="s-fading" style="flex: {c.fading}"></i>{/if}
                </span>
              </td>
            {/each}
          </tr>
          {#each stateRows(data.counts.directions) as r (r.state)}
            <tr>
              <th scope="row"><StateMark state={r.state} title="" />{STATE_NAMES[r.state]}</th>
              {#each dirs as x (x.d)}<td class:off={!data.counts.directions[x.d].enabled} class:zero={!r[x.d]}>{fmt(r[x.d])}</td>{/each}
            </tr>
          {/each}
          <tr class="ret">
            <th scope="row">Remembered<span class="sub">reviews in 30 days</span></th>
            {#each dirs as x (x.d)}
              {@const r = data.retention[x.d]}
              <td class:off={!data.counts.directions[x.d].enabled}><b>{pct(r.rate)}</b>{#if r.reviews}<span class="sub">of {fmt(r.reviews)}</span>{/if}</td>
            {/each}
          </tr>
        </tbody>
      </table>
    </div>

    {#if data.coverage.some((b) => b.words)}
      <div class="section-label">By frequency</div>
      <div class="panel">
        <BandBars bands={data.coverage} />
        <p class="foot">Words you know of those in the app, by how common they are in English.</p>
      </div>
    {/if}

    {#if cur && v?.scale?.points.length}
      <div class="section-label">Your vocabulary next to others</div>
      <div class="panel ladder-panel">
        <ScaleLadder scale={v.scale} value={cur.adjusted} />
      </div>
    {/if}

    {#if history.length}
      <div class="section-label">Tests</div>
      <div class="group">
        {#each history as h (h.testId)}
          <div class="row">
            <span class="grow num">≈ {fmt(h.adjusted)}<span class="sub">≈ {fmt(h.nativeEquivalent)} as natives count</span></span>
            {#if !h.valid}<span class="chip">not used</span>{:else if h.reliability === 'low'}<span class="chip">rough</span>{/if}
            <span class="value">{dateText(h.completedAt)}</span>
          </div>
        {/each}
      </div>
    {/if}
  {/if}
</div>

<style>
  .panel {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-m);
    padding: 14px;
  }
  .hero {
    display: flex;
    flex-direction: column;
    padding: 16px 16px 18px;
  }
  .big {
    font-family: var(--font-display);
    font-size: 46px;
    line-height: 1.05;
    font-weight: 700;
    letter-spacing: -0.03em;
    font-variant-numeric: tabular-nums;
  }
  .approx {
    color: var(--muted);
    font-weight: 500;
    margin-right: 6px;
  }
  .what {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 10px;
    font-size: 15px;
    color: var(--muted);
    margin-top: 3px;
    font-variant-numeric: tabular-nums;
  }
  .change.up {
    color: var(--good);
    font-weight: 500;
  }
  .levels {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 14px;
  }
  .cefr {
    padding: 3px 9px;
    border-radius: 6px;
    background: var(--accent-soft);
    border: 1px solid var(--accent-ring);
    color: var(--accent);
    font: 700 13.5px/1.15 var(--mono);
  }
  .cefr.dim {
    color: var(--muted);
    background: var(--surface-2);
    border-color: var(--border);
  }
  .bar {
    display: block;
    flex: 1;
    height: 6px;
    border-radius: 3px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .bar i {
    display: block;
    height: 100%;
    border-radius: 3px;
    background: var(--accent);
  }
  .next {
    font-size: 13px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .test b {
    font-weight: 600;
    color: var(--accent);
  }

  .headline {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 8px;
    font-size: 15px;
    font-variant-numeric: tabular-nums;
  }
  .headline b,
  .today b {
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: var(--text);
  }
  .aside {
    font-size: 13px;
    color: var(--muted);
  }
  .foot {
    margin: 10px 0 0;
    font-size: 13px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
    text-wrap: pretty;
  }

  .stats {
    display: flex;
    gap: 28px;
  }
  .caption {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    margin: 12px 0 6px;
    padding-top: 11px;
    border-top: 1px solid var(--border);
    font-size: 13px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .stats span {
    display: flex;
    flex-direction: column;
    font-size: 13px;
    color: var(--muted);
  }
  .stats b {
    font-family: var(--font-display);
    font-size: 24px;
    line-height: 1.2;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: var(--text);
    font-variant-numeric: tabular-nums;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 15px;
    font-variant-numeric: tabular-nums;
  }
  thead th {
    width: 31%;
    padding: 0 0 6px;
    font-weight: 600;
    white-space: nowrap;
  }
  th,
  td {
    padding: 5px 0;
    line-height: 1.3;
    text-align: right;
    vertical-align: top;
  }
  td + td,
  th + th,
  td + th {
    padding-left: 14px;
  }
  tbody th {
    font-weight: 400;
    text-align: left;
    white-space: nowrap;
  }
  tbody th :global(.state-mark) {
    margin-right: 8px;
    vertical-align: -1.5px;
  }
  table .sub {
    display: block;
    font-size: 13px;
    font-weight: 400;
    color: var(--muted);
  }
  .zero {
    color: var(--faint);
  }
  .off {
    color: var(--faint);
  }
  .ret > * {
    border-top: 1px solid var(--border);
    padding-top: 9px;
  }
  tr:has(+ .ret) > * {
    padding-bottom: 9px;
  }
  .ret b {
    font-weight: 650;
  }
  /* Wraps on the narrowest screens rather than push the numbers out. */
  .ret .sub {
    white-space: normal;
  }
  .stack {
    display: flex;
    gap: 1.5px;
    height: 8px;
    border-radius: 4px;
    overflow: hidden;
    background: var(--surface-2);
  }
  .stack i {
    min-width: 3px;
  }
  .stack.off {
    filter: grayscale(1);
    opacity: 0.5;
  }
  .s-new {
    background: var(--c-new);
  }
  .s-learn {
    background: var(--c-learn);
  }
  .s-known {
    background: var(--c-review);
  }
  /* Fading: still in review but due — the known colour, hatched. */
  .s-fading {
    background: repeating-linear-gradient(-45deg, color-mix(in srgb, var(--c-review) 55%, transparent) 0 2px, transparent 2px 5px);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c-review) 60%, transparent);
  }

  .ladder-panel {
    padding: 4px 14px;
  }
  .deck {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    gap: 8px 12px;
    padding-bottom: 14px;
  }
  .deck .bar {
    grid-column: 1 / -1;
    height: 4px;
  }
  .num {
    font-variant-numeric: tabular-nums;
  }
  .value,
  .today {
    flex: none;
    font-size: 15px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .today {
    font-size: 13px;
  }
  .today b {
    margin-right: 2px;
  }
</style>
