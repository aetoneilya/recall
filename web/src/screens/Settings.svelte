<script lang="ts">
  import ClaudeAccess from '../components/ClaudeAccess.svelte'
  import DeckSettings from '../components/DeckSettings.svelte'
  import Disclosure from '../components/Disclosure.svelte'
  import NewDeck from '../components/NewDeck.svelte'
  import PackList from '../components/PackList.svelte'
  import TagManager from '../components/TagManager.svelte'
  import TokenSheet from '../components/TokenSheet.svelte'
  import ZonePicker from '../components/ZonePicker.svelte'
  import { HttpError } from '../lib/api.ts'
  import { api, flushNow, setMe, signOutLocally, status } from '../lib/app.svelte.ts'
  import { getDecks } from '../lib/decks.ts'
  import { session } from '../lib/review.svelte.ts'
  import { router } from '../lib/router.svelte.ts'
  import { canSay, say } from '../lib/say.ts'
  import { deviceZone, fsrsText, patchMeOptimistic, syncedText, zoneLabel, zoneOffset, zoneValue, type MeFieldPatch } from '../lib/settings.ts'
  import { loadSpeakOnReveal, saveSpeakOnReveal } from '../lib/speech.ts'
  import {
    applyStyle,
    applyTheme,
    applyWordFont,
    loadStyle,
    loadTheme,
    loadWordFont,
    STYLES,
    WORD_FONTS,
    type StyleChoice,
    type ThemeChoice,
    type WordFontChoice,
  } from '../lib/theme.ts'
  import { errorText, showToast } from '../lib/toast.svelte.ts'
  import type { AuthVia, DeckPatch, DeckWithCounts, Me, NewToken, PackInfo } from '../lib/types.ts'

  const me = $derived(status.me)

  // ---- decks ----

  // The review screen's cached copy paints the decks at once (and offline);
  // the fetch below brings fresh counts.
  const cached = Object.values(session.decks) as Partial<DeckWithCounts>[]
  let decks = $state<DeckWithCounts[] | null>(cached.length && cached.every((d) => d.counts) ? ($state.snapshot(cached) as DeckWithCounts[]) : null)
  let decksError = $state('')

  async function loadDecks() {
    decksError = ''
    try {
      decks = await getDecks(true)
    } catch (e) {
      if (!decks) decksError = errorText(e)
    }
  }
  void loadDecks()

  // Deck settings: shown at once (and the review queue follows at once),
  // sent in the background, put back with a note if the server refuses.
  async function patchDeck(d: DeckWithCounts, p: DeckPatch) {
    const before = Object.fromEntries(Object.keys(p).map((k) => [k, d[k as keyof DeckPatch]])) as DeckPatch
    Object.assign(d, p)
    session.applyDeck($state.snapshot(d) as DeckWithCounts)
    try {
      await api.patchDeck(d.id, p)
      // The queue reflects the change by the time Review is back on screen.
      void session.refresh()
    } catch (e) {
      Object.assign(d, before)
      session.applyDeck($state.snapshot(d) as DeckWithCounts)
      showToast(`Not saved: ${errorText(e)}`)
    }
  }

  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  // The saved value before a burst of taps: a refusal goes back to it.
  const saved = new Map<string, number>()
  function setNew(d: DeckWithCounts, delta: number) {
    const v = Math.max(0, Math.min(999, d.newPerDay + delta))
    if (v === d.newPerDay) return
    if (!saved.has(d.id)) saved.set(d.id, d.newPerDay)
    const before = saved.get(d.id)!
    d.newPerDay = v
    clearTimeout(timers.get(d.id))
    timers.set(
      d.id,
      setTimeout(async () => {
        saved.delete(d.id)
        try {
          await api.patchDeck(d.id, { newPerDay: v })
          void session.refresh()
        } catch (e) {
          d.newPerDay = before
          showToast(`Not saved: ${errorText(e)}`)
        }
      }, 600),
    )
  }

  // Cards came, went or moved: the lists and the queue follow.
  function cardsChanged() {
    status.factsVersion++
    status.wordsVersion++
    void session.refresh()
  }

  // A deck and, after the second tap, every card in it with its history.
  async function removeDeck(d: DeckWithCounts) {
    const before = decks
    decks = (decks ?? []).filter((x) => x.id !== d.id)
    try {
      const r = await api.deleteDeck(d.id, true)
      const n = r.words + r.facts
      showToast(n ? `Deleted “${d.name}” and ${n} ${n === 1 ? 'card' : 'cards'}` : `Deleted “${d.name}”`)
      cardsChanged()
      // A pack whose cards went with the deck can be added again.
      void loadPacks()
      void getDecks(true).catch(() => {})
    } catch (e) {
      decks = before
      showToast(`Not deleted: ${errorText(e)}`)
    }
  }

  // A deck into another: its cards move with its name as a tag; the emptied
  // deck goes. Cards the target already has stay behind (and are listed).
  async function merge(d: DeckWithCounts, intoId: string) {
    const into = decks?.find((x) => x.id === intoId)
    if (!into) return
    try {
      const r = await api.mergeDeck(d.id, into.id)
      const n = r.moved.words + r.moved.facts
      const left = r.skipped.length ? ` · ${r.skipped.length} already there, left in “${d.name}”` : ''
      showToast(`Moved ${n} ${n === 1 ? 'card' : 'cards'} into “${into.name}”, tagged “${d.name}”${left}`)
      cardsChanged()
      void loadDecks()
    } catch (e) {
      showToast(`Not merged: ${errorText(e)}`)
    }
  }

  function deckAdded(d: DeckWithCounts) {
    decks = [...(decks ?? []), d]
    session.applyDeck(d)
    void loadDecks()
    void session.refresh()
  }

  // The deck whose tags are being managed (a sheet).
  let tagsDeck = $state<DeckWithCounts | null>(null)
  function closeTags() {
    tagsDeck = null
    void loadDecks()
  }

  // ---- packs ----

  let packs = $state<PackInfo[]>([])
  let addingPack = $state<string | null>(null)
  async function loadPacks() {
    try {
      packs = await api.packs()
    } catch {
      // The row waits for the next visit.
    }
  }
  void loadPacks()

  async function addPack(p: PackInfo, deckId?: string) {
    if (addingPack) return
    addingPack = p.id
    try {
      const r = await api.addPack(p.id, deckId || p.deckId)
      packs = r.packs
      const deck = r.packs.find((x) => x.id === p.id)?.deckName ?? p.deckName
      const unit = p.format === 'words' ? (r.added === 1 ? 'word' : 'words') : r.added === 1 ? 'card' : 'cards'
      showToast(`Added ${r.added} ${unit} to “${deck}”${r.duplicates ? ` · ${r.duplicates} already there` : ''}`)
      cardsChanged()
      void loadDecks()
    } catch (e) {
      showToast(`Not added: ${errorText(e)}`)
    } finally {
      addingPack = null
    }
  }

  // Sent here for a pack (the empty handbook): they come open and in view.
  const toPacks = router.route.query.has('packs')
  let more = $state<HTMLElement>()
  $effect(() => {
    if (toPacks && packs.length) more?.scrollIntoView()
  })

  // ---- sound ----

  let speakOnReveal = $state(loadSpeakOnReveal())

  // Turning it on says a word, so the voice and the volume are no surprise.
  function setSpeakOnReveal(on: boolean) {
    speakOnReveal = on
    saveSpeakOnReveal(on)
    if (on) say({ term: 'to remember', lang: 'en' })
  }

  // ---- reminders ----

  const meStore = {
    get: () => (status.me ? ($state.snapshot(status.me) as Me) : null),
    set: (m: Me) => setMe(m),
  }

  async function patch(p: MeFieldPatch) {
    const ok = await patchMeOptimistic(meStore, p, api.patchMe, (e) => showToast(`Not saved: ${errorText(e)}`))
    if (ok && p.timeZone) session.markStale()
  }

  const device = deviceZone()
  let zoneOpen = $state(false)
  function pickZone(z: string) {
    zoneOpen = false
    if (me && z !== me.timeZone) void patch({ timeZone: z })
  }

  const isTime = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v)

  function setTime(key: 'reminderTime' | 'eveningReminderTime' | 'weeklyReportTime', el: HTMLInputElement) {
    const v = el.value
    // Cleared or half-typed (desktop): put the saved value back.
    if (!isTime(v)) {
      el.value = me?.[key] ?? ''
      return
    }
    if (me && me[key] !== v) void patch({ [key]: v })
  }

  // Remembered so switching the evening nudge off and on keeps its time.
  let lastEvening = $state('21:00')
  $effect(() => {
    if (me?.eveningReminderTime) lastEvening = me.eveningReminderTime
  })

  const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  // Monday first in the picker.
  const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]

  // ---- appearance ----

  let theme = $state<ThemeChoice>(loadTheme())
  let style = $state<StyleChoice>(loadStyle())
  let wordFont = $state<WordFontChoice>(loadWordFont())

  const THEMES: { label: string; value: ThemeChoice }[] = [
    { label: 'Auto', value: 'auto' },
    { label: 'Light', value: 'light' },
    { label: 'Dark', value: 'dark' },
  ]

  function setTheme(t: ThemeChoice) {
    theme = t
    applyTheme(t)
  }

  function setStyle(s: StyleChoice) {
    style = s
    applyStyle(s)
  }

  function setWordFont(f: WordFontChoice) {
    wordFont = f
    applyWordFont(f)
  }

  // ---- scheduling: FSRS ----

  let retention = $state(0.9)
  $effect(() => {
    if (me?.fsrs) retention = me.fsrs.requestRetention
  })
  const percent = $derived(`${Math.round(retention * 100)}%`)
  let optimizing = $state(false)
  let haveReviews = $state<number | null>(null)
  const params = $derived(me?.fsrs ? fsrsText(me.fsrs, haveReviews) : null)

  async function setRetention(v: number) {
    if (!me?.fsrs || Math.abs(v - me.fsrs.requestRetention) < 0.001) return
    const before = me.fsrs.requestRetention
    try {
      setMe(await api.patchMe({ requestRetention: Math.round(v * 100) / 100 }))
      session.markStale()
    } catch (e) {
      retention = before
      showToast(`Not saved: ${errorText(e)}`)
    }
  }

  async function optimize() {
    if (optimizing) return
    optimizing = true
    try {
      const r = await api.optimizeFsrs()
      if (r.reviews !== null) haveReviews = r.reviews
      void loadMe()
      showToast(r.adopted ? `Personal parameters trained on ${r.reviews?.toLocaleString('en-US') ?? 'your'} reviews` : `Kept the current parameters${r.reason ? `: ${r.reason}` : ''}`)
    } catch (e) {
      if (e instanceof HttpError && e.status === 422) {
        haveReviews = typeof e.data.reviews === 'number' ? e.data.reviews : haveReviews
        showToast(`Not enough reviews yet${haveReviews !== null ? ` (${haveReviews} of ${e.data.minReviews ?? me?.fsrs?.minReviews ?? '?'})` : ''}`)
      } else if (e instanceof HttpError && e.status === 429) {
        const h = Math.max(1, Math.ceil(Number(e.data.retryAfterSeconds ?? 3600) / 3600))
        showToast(`Trained recently — try again in ${h} h`)
      } else showToast(errorText(e))
    } finally {
      optimizing = false
    }
  }

  async function loadMe() {
    try {
      setMe(await api.me())
    } catch {
      // The next visit shows it.
    }
  }

  // ---- Claude ----

  const mcpUrl = `${location.origin}/mcp`
  let created = $state<NewToken | null>(null)

  // ---- account ----

  const viaText: Record<AuthVia, string> = {
    telegram: 'Signed in through Telegram',
    session: 'Signed in on this device',
    bearer: 'Signed in with an API token',
    dev: 'Dev mode, no sign-in',
  }

  const waiting = $derived(status.pending + status.pendingWords)

  // The refresh uploads what waits, then fetches the day.
  async function syncNow() {
    const before = status.lastSync
    await session.refresh()
    showToast(status.lastSync !== before ? 'Synced' : status.online ? 'Sync failed, will retry' : 'Offline, will retry')
  }

  let mockOffline = $state(false)
  function setMockOffline(v: boolean) {
    mockOffline = v
    const ctl = (window as unknown as { __recallMock?: { offline: boolean } }).__recallMock
    if (ctl) ctl.offline = v
    if (!v) void syncNow()
  }

  async function logout() {
    // What is pending goes up under this account first.
    await flushNow()
    try {
      await api.logout()
    } catch {
      // Signing out locally is what matters.
    }
    status.auth = 'login'
    // This account's cards don't stay on the device for the next one.
    await signOutLocally()
  }
</script>

<div class="screen">
  <div class="screen-title"><h1>Settings</h1></div>

  <div class="section-label first">Decks</div>
  {#if decks}
    {#each decks as d (d.id)}
      <DeckSettings
        deck={d}
        others={decks.filter((x) => x.id !== d.id)}
        unfolded={decks.length === 1}
        onpatch={(p) => void patchDeck(d, p)}
        onnewperday={(delta) => setNew(d, delta)}
        ontags={() => (tagsDeck = d)}
        onmerge={(intoId) => void merge(d, intoId)}
        onremove={() => void removeDeck(d)}
      />
    {/each}
    <div class="group" bind:this={more}>
      <NewDeck unfolded={!decks.length} onadded={deckAdded} />
      {#if packs.length}<PackList {packs} {decks} adding={addingPack} unfolded={toPacks} onadd={(p, deckId) => void addPack(p, deckId)} />{/if}
    </div>
  {:else if decksError}
    <div class="group">
      <div class="row">
        <span class="grow">Couldn't load your decks <span class="sub">{decksError}</span></span>
        <button class="btn small" onclick={loadDecks}>Retry</button>
      </div>
    </div>
  {:else}
    <div class="group skel-group" aria-label="Loading">
      <div class="row"><span class="skel" style="width: 34%; height: 14px"></span><span class="skel" style="width: 48%"></span></div>
    </div>
  {/if}

  {#if canSay()}
    <div class="section-label">Sound</div>
    <div class="group">
      <label class="row">
        <span class="grow">Say the word on reveal <span class="sub">{me?.speech ? "An AI voice from OpenAI, not a person; offline, the device's own" : "With the device's own voice"}</span></span>
        <input type="checkbox" class="switch" checked={speakOnReveal} onchange={(e) => setSpeakOnReveal(e.currentTarget.checked)} />
      </label>
    </div>
  {/if}

  {#if me}
    <div class="section-label">Reminders</div>
    <div class="group">
      <label class="row">
        <span class="grow">Morning reminder <span class="sub">What's due today</span></span>
        <input class="time" type="time" value={me.reminderTime} onchange={(e) => setTime('reminderTime', e.currentTarget)} />
      </label>
      <label class="row">
        <span class="grow">Evening nudge <span class="sub">Only if nothing was reviewed</span></span>
        <input
          type="checkbox"
          class="switch"
          checked={me.eveningReminderTime !== null}
          onchange={(e) => patch({ eveningReminderTime: e.currentTarget.checked ? lastEvening : null })}
        />
      </label>
      {#if me.eveningReminderTime !== null}
        <label class="row">
          <span class="grow">Evening time</span>
          <input class="time" type="time" value={me.eveningReminderTime} onchange={(e) => setTime('eveningReminderTime', e.currentTarget)} />
        </label>
      {/if}
      {#if me.weeklyReport !== undefined}
        <label class="row">
          <span class="grow">Weekly report <span class="sub">Your progress, once a week</span></span>
          <input type="checkbox" class="switch" checked={me.weeklyReport} onchange={(e) => patch({ weeklyReport: e.currentTarget.checked })} />
        </label>
        {#if me.weeklyReport && me.weeklyReportDay !== undefined}
          <div class="row sent">
            <span>Sent on</span>
            <span class="when">
              <select class="time day" value={me.weeklyReportDay} onchange={(e) => patch({ weeklyReportDay: Number(e.currentTarget.value) })} aria-label="Weekly report day">
                {#each DAY_ORDER as d (d)}<option value={d}>{WEEKDAYS[d]}</option>{/each}
              </select>
              {#if me.weeklyReportTime}
                <input class="time" type="time" value={me.weeklyReportTime} aria-label="Weekly report time" onchange={(e) => setTime('weeklyReportTime', e.currentTarget)} />
              {/if}
            </span>
          </div>
        {/if}
      {/if}
      <Disclosure label="Time zone" value={zoneValue(me.timeZone)} bind:open={zoneOpen}>
        <ZonePicker value={me.timeZone} onpick={pickZone} />
      </Disclosure>
      {#if !zoneOpen && device && device !== me.timeZone}
        <div class="row">
          <span class="grow">Use this device's zone <span class="sub">{zoneLabel(device)} · {zoneOffset(device)}</span></span>
          <button class="btn small" onclick={() => pickZone(device)}>Use</button>
        </div>
      {/if}
    </div>
    <p class="caption">
      {me.botUsername ? `Sent by @${me.botUsername} in Telegram.` : 'Sent by the Telegram bot.'} The study day starts at {me.dayStartHour}:00.
    </p>
  {/if}

  <div class="section-label">Appearance</div>
  {#if !status.telegram}
    <div class="seg" role="radiogroup" aria-label="Theme">
      {#each THEMES as t (t.value)}
        <button role="radio" aria-checked={theme === t.value} class:on={theme === t.value} onclick={() => setTheme(t.value)}>{t.label}</button>
      {/each}
    </div>
    <div class="styles" role="radiogroup" aria-label="Palette">
      {#each STYLES as s (s.id)}
        <button role="radio" aria-checked={style === s.id} class="style-card" class:on={style === s.id} onclick={() => setStyle(s.id)}>
          <span class="s-head">
            <b>{s.name}</b>
            <span class="s-dots" aria-hidden="true">
              {#each s.dots as c (c)}<i style="background: {c}"></i>{/each}
            </span>
          </span>
          <small>{s.note}</small>
        </button>
      {/each}
    </div>
    <div class="section-label font">Word font</div>
  {/if}
  <div class="seg fonts" role="radiogroup" aria-label="Word font">
    {#each WORD_FONTS as f (f.id)}
      <button role="radio" aria-checked={wordFont === f.id} class="font-{f.id}" class:on={wordFont === f.id} onclick={() => setWordFont(f.id)}>
        <span class="specimen" aria-hidden="true">Aa</span>
        <span>{f.label}</span>
      </button>
    {/each}
  </div>

  <!-- Set once, if ever: folded, so the settings above stay short. -->
  <div class="group rare">
    {#if params}
      <Disclosure label="Scheduling" value={percent}>
        <div class="row col">
          <span class="retention">Desired retention <b>{percent}</b></span>
          <input
            class="range"
            type="range"
            min="0.75"
            max="0.97"
            step="0.01"
            bind:value={retention}
            onchange={() => setRetention(Number(retention))}
            aria-label="Desired retention"
          />
          <span class="sub">How sure you want to be of remembering a card when it comes up. Higher means more reviews; 90% is the usual balance.</span>
        </div>
        <div class="row">
          <span class="grow">{params.title} <span class="sub">{params.sub}</span></span>
          <button class="btn small" onclick={optimize} disabled={optimizing}>{optimizing ? 'Training…' : 'Train now'}</button>
        </div>
      </Disclosure>
    {/if}
    <Disclosure label="Connect Claude" sub="claude.ai connector, tokens for Claude Code">
      <ClaudeAccess {mcpUrl} manageTokens={!!me && me.authenticatedVia !== 'bearer'} oncreated={(t) => (created = t)} />
    </Disclosure>
  </div>

  <div class="section-label">Account</div>
  <div class="group">
    <div class="row">
      <span class="grow">
        <span class="who"><b>{me?.user.name || (me ? `id ${me.user.telegramId}` : 'Your account')}</b>{#if me?.user.isOwner}<span class="chip">owner</span>{/if}</span>
        <span class="sub">{me ? viaText[me.authenticatedVia] : status.telegram ? viaText.telegram : 'Signed in'}</span>
      </span>
      {#if !status.telegram && me?.authenticatedVia !== 'bearer'}<button class="btn danger small" onclick={logout}>Log out</button>{/if}
    </div>
    <div class="row">
      <span class="grow">
        {waiting ? `${waiting} ${waiting === 1 ? 'change' : 'changes'} waiting to upload` : 'Everything uploaded'}
        <span class="sub">{status.online ? 'Online' : 'Offline'} · {syncedText(status.lastSync)}</span>
      </span>
      <button class="btn small" onclick={syncNow}>Sync now</button>
    </div>
    {#if status.mock}
      <label class="row">
        <span class="grow">Simulate offline <span class="sub">Mock mode only</span></span>
        <input type="checkbox" class="switch" checked={mockOffline} onchange={(e) => setMockOffline(e.currentTarget.checked)} />
      </label>
    {/if}
  </div>

  <p class="version">Mnemosyne · {__BUILD__}{status.mock ? ' · mock' : ''}</p>
</div>

{#if created}<TokenSheet {created} {mcpUrl} onclose={() => (created = null)} />{/if}

{#if tagsDeck}<TagManager deckId={tagsDeck.id} deckName={tagsDeck.name} tags={tagsDeck.tags} onclose={closeTags} />{/if}

<style>
  .section-label.first {
    margin-top: 6px;
  }
  /* One panel per deck, then the ways to get another. */
  .screen > :global(.group + .group) {
    margin-top: 10px;
  }
  .caption {
    font-size: 13px;
    line-height: 1.4;
    color: var(--muted);
    margin: 8px 16px 0;
    text-wrap: pretty;
  }
  .who {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .who b {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 600;
  }
  .who .chip {
    flex: none;
  }

  /* `background-color`: the shorthand would take the select's chevron away. */
  .time {
    width: auto;
    min-width: 84px;
    min-height: 40px;
    flex: none;
    padding: 6px 10px;
    border: 0;
    border-radius: 8px;
    background-color: var(--surface-2);
    font-variant-numeric: tabular-nums;
    text-align: center;
  }
  .time::-webkit-calendar-picker-indicator {
    display: none;
  }
  .time.day {
    min-width: 0;
    padding-right: 28px;
    background-position: right 10px center;
    text-align: left;
  }

  /* The day and the time go under the label where they don't fit beside it. */
  .sent {
    flex-wrap: wrap;
    row-gap: 8px;
  }
  .when {
    display: flex;
    gap: 8px;
    margin-left: auto;
  }

  .rare {
    margin-top: 28px;
  }
  .retention {
    display: flex;
    justify-content: space-between;
  }
  .retention b {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .range {
    padding: 0;
    border: 0;
    background: transparent;
    box-shadow: none;
    -webkit-appearance: auto;
    appearance: auto;
    height: 28px;
  }
  .range:focus {
    box-shadow: none;
  }

  .section-label.font {
    margin-top: 16px;
  }
  .seg.fonts button {
    height: 52px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    font-size: 12px;
  }
  .seg.fonts .specimen {
    font-size: 18px;
    line-height: 1.1;
    color: var(--text);
  }
  .seg.fonts .font-sans .specimen {
    font-family: var(--font-display);
    font-weight: 650;
  }
  .seg.fonts .font-serif .specimen {
    font-family: var(--font-serif);
    font-weight: 500;
  }
  .seg.fonts .font-rounded .specimen {
    font-family: var(--font-rounded);
    font-weight: 650;
  }
  .seg.fonts .font-mono .specimen {
    font-family: var(--mono);
    font-size: 16px;
    font-weight: 600;
  }
  .styles {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin-top: 10px;
  }
  .style-card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
    padding: 10px 12px;
    border-radius: var(--radius-m);
    background: var(--surface);
    border: 1px solid var(--border);
    text-align: left;
    transition:
      border-color var(--t-fast) ease,
      background-color var(--t-fast) ease,
      transform var(--t-press) var(--ease-out);
  }
  .style-card:active {
    transform: scale(0.98);
  }
  .style-card.on {
    border-color: var(--accent);
    box-shadow: inset 0 0 0 1px var(--accent);
  }
  .s-head {
    width: 100%;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .s-head b {
    font-size: 15px;
    font-weight: 600;
  }
  .s-dots {
    display: inline-flex;
    gap: 4px;
  }
  .s-dots i {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    border: 1px solid var(--border-strong);
  }
  .style-card small {
    font-size: 12.5px;
    color: var(--muted);
  }
  .version {
    text-align: center;
    font-size: 12px;
    color: var(--faint);
    margin-top: 28px;
  }
</style>
