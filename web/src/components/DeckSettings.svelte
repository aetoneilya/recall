<script lang="ts">
  import { untrack } from 'svelte'
  import { hasDeckLanguages } from '../lib/decks.ts'
  import { showToast } from '../lib/toast.svelte.ts'
  import type { DeckPatch, DeckWithCounts, TypeAnswer } from '../lib/types.ts'
  import ConfirmButton from './ConfirmButton.svelte'
  import Disclosure from './Disclosure.svelte'
  import Icon from './Icon.svelte'

  // One deck's settings, folded into a row that says what it holds. The list
  // (Settings) saves them; this shows them and asks.
  let {
    deck: d,
    others,
    unfolded = false,
    onpatch,
    onnewperday,
    ontags,
    onmerge,
    onremove,
  }: {
    deck: DeckWithCounts
    // The decks it can be merged into.
    others: DeckWithCounts[]
    // How it starts: the only deck is open.
    unfolded?: boolean
    onpatch: (p: DeckPatch) => void
    onnewperday: (delta: number) => void
    ontags: () => void
    onmerge: (intoId: string) => void
    onremove: () => void
  } = $props()

  let open = $state(untrack(() => unfolded))
  const t = $derived((d.targetLang ?? '').toUpperCase())
  const n = $derived((d.nativeLang ?? '').toUpperCase())
  const cards = (k: number) => `${k} ${k === 1 ? 'card' : 'cards'}`

  const GATES: { label: string; value: number | null }[] = [
    { label: 'At once', value: null },
    { label: '3 d', value: 3 },
    { label: '7 d', value: 7 },
    { label: '14 d', value: 14 },
    { label: '30 d', value: 30 },
  ]
  const TYPE_ANSWERS = $derived<{ label: string; value: TypeAnswer }[]>([
    { label: 'Off', value: 'off' },
    { label: `${n} → ${t}`, value: 'reverse' },
    { label: 'Both', value: 'both' },
  ])

  // Renaming in place: tap the name, type, Enter (or leave the field).
  let renaming = $state(false)
  let name = $state('')
  function startRename() {
    name = d.name
    renaming = true
  }
  function rename() {
    if (!renaming) return
    renaming = false
    const next = name.replace(/\s+/g, ' ').trim()
    if (next && next !== d.name) onpatch({ name: next })
  }

  function setDirection(dir: 'forwardEnabled' | 'reverseEnabled', el: HTMLInputElement) {
    const other = dir === 'forwardEnabled' ? d.reverseEnabled : d.forwardEnabled
    // One direction always stays on.
    if (!el.checked && !other) {
      el.checked = true
      showToast('Keep at least one direction on')
      return
    }
    onpatch({ [dir]: el.checked })
  }
</script>

<div class="group">
  <Disclosure label={d.name} sub="{cards(d.counts.total - d.counts.dropped)} · {d.newPerDay} new a day" bind:open>
    {#if renaming}
      <form class="row" onsubmit={(e) => (e.preventDefault(), rename())}>
        <!-- svelte-ignore a11y_autofocus -->
        <input class="name" bind:value={name} autofocus onblur={rename} onkeydown={(e) => e.key === 'Escape' && (renaming = false)} aria-label="Deck name" autocomplete="off" enterkeyhint="done" />
      </form>
    {:else}
      <button class="row" onclick={startRename}>
        <span class="grow">Name</span>
        <span class="value">{d.name}</span>
        <span class="edit"><Icon name="edit" size={16} /></span>
      </button>
    {/if}
    <div class="row">
      <span class="grow">New cards a day <span class="sub">{d.counts.newTotal ? `${d.counts.newTotal} not started yet` : 'Every card started'}</span></span>
      <div class="stepper">
        <button onclick={() => onnewperday(-1)} disabled={d.newPerDay <= 0} aria-label="Fewer new {d.name} cards"><Icon name="minus" size={18} stroke={2} /></button>
        <span>{d.newPerDay}</span>
        <button onclick={() => onnewperday(1)} aria-label="More new {d.name} cards"><Icon name="plus" size={18} stroke={2} /></button>
      </div>
    </div>
    {#if hasDeckLanguages(d)}
      <label class="row">
        <span class="grow">{t} → {n} <span class="muted">recognise</span><span class="sub">See the word, recall what it means</span></span>
        <input type="checkbox" class="switch" checked={d.forwardEnabled} onchange={(e) => setDirection('forwardEnabled', e.currentTarget)} />
      </label>
      <label class="row">
        <span class="grow">{n} → {t} <span class="muted">recall</span><span class="sub">See the meaning, produce the word</span></span>
        <input type="checkbox" class="switch" checked={d.reverseEnabled} onchange={(e) => setDirection('reverseEnabled', e.currentTarget)} />
      </label>
      {#if d.forwardEnabled && d.reverseEnabled}
        <div class="row col">
          <span>When {n} → {t} joins <span class="sub">Once {t} → {n} has held for this long</span></span>
          <div class="seg gates" role="radiogroup" aria-label="When {n} → {t} joins">
            {#each GATES as g (g.label)}
              <button role="radio" aria-checked={d.reverseAfterDays === g.value} class:on={d.reverseAfterDays === g.value} onclick={() => onpatch({ reverseAfterDays: g.value })}>{g.label}</button>
            {/each}
          </div>
        </div>
      {:else}
        <p class="note">A direction you turn off keeps its history and comes back as it was.</p>
      {/if}
      <div class="row col">
        <span>Type the answer <span class="sub">Instead of just revealing it; typos count as Hard</span></span>
        <div class="seg" role="radiogroup" aria-label="Type the answer">
          {#each TYPE_ANSWERS as o (o.value)}
            <button role="radio" aria-checked={d.typeAnswer === o.value} class:on={d.typeAnswer === o.value} onclick={() => onpatch({ typeAnswer: o.value })}>{o.label}</button>
          {/each}
        </div>
      </div>
    {/if}
    {#if d.tags?.length}
      <button class="row" onclick={ontags}>
        <span class="grow">Tags <span class="sub">Rename, nest with "/", or remove</span></span>
        <span class="value">{d.tags.length}</span>
        <Icon name="chevron" size={16} stroke={2} />
      </button>
    {/if}
    {#if others.length}
      <!-- A native select over the row: one tap opens the system picker. -->
      <label class="row merge">
        <span class="grow">Merge into another deck <span class="sub">Its cards move there, tagged “{d.name}”</span></span>
        <Icon name="chevron" size={16} stroke={2} />
        <select onchange={(e) => (onmerge(e.currentTarget.value), (e.currentTarget.value = ''))} aria-label="Merge {d.name} into">
          <option value="">Merge into…</option>
          {#each others as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
        </select>
      </label>
    {/if}
    <ConfirmButton class="row danger" onconfirm={onremove} confirmLabel={d.counts.total ? `Delete ${cards(d.counts.total)} and ${d.counts.total === 1 ? 'its' : 'their'} history?` : 'Tap again to delete'}>Delete deck</ConfirmButton>
  </Disclosure>
</div>

<style>
  .name {
    padding: 8px 12px;
  }
  .edit {
    flex: none;
    display: flex;
    color: var(--faint);
  }
  .stepper {
    flex: none;
    display: flex;
    align-items: center;
    background: var(--surface-2);
    border-radius: 10px;
  }
  .stepper button {
    width: 44px;
    height: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--accent);
    border-radius: 10px;
    transition: background-color var(--t-fast) ease;
  }
  .stepper button:active:not(:disabled) {
    background: color-mix(in srgb, var(--accent) 14%, transparent);
    transition-duration: 0ms;
  }
  .stepper span {
    min-width: 32px;
    text-align: center;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
  }
  /* "At once" next to four short ones. */
  .gates {
    grid-auto-columns: auto;
    justify-content: stretch;
  }
  /* A footnote to the switches above it, so no separator. */
  .note {
    margin: 0;
    padding: 0 16px 12px;
    font-size: 13px;
    line-height: 1.4;
    color: var(--muted);
  }
  .note::before {
    display: none;
  }
  /* A tint, not the button's outline: the panel's corners would cut it. */
  .group :global(.row.danger.armed) {
    outline: 0;
    background-color: var(--again-bg);
  }
  .merge {
    position: relative;
  }
  .merge select {
    position: absolute;
    inset: 0;
    height: 100%;
    padding: 0;
    opacity: 0;
    cursor: pointer;
  }
  .merge:has(select:focus-visible) {
    box-shadow: inset 0 0 0 2px var(--accent);
  }
</style>
