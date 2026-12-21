<script lang="ts">
  import { cleanExercise } from '@recall/core'
  import { tick, untrack } from 'svelte'
  import { api } from '../lib/app.svelte.ts'
  import { answerLine, exerciseProblem, historyLine, splitOptions } from '../lib/exerciseText.ts'
  import { session } from '../lib/review.svelte.ts'
  import { errorText, showToast } from '../lib/toast.svelte.ts'
  import type { ExerciseInfo } from '../lib/types.ts'
  import ConfirmButton from './ConfirmButton.svelte'
  import Disclosure from './Disclosure.svelte'
  import Icon from './Icon.svelte'

  // A card's exercises, in its editor: a row opens to why the answer is
  // right, leaving it out of reviews and deleting it; the last row, to a form
  // that adds one. `count`: those that make it a grammar rule, from three on
  // (written ones don't: they need grading). `start`: a rule just added, its
  // form is open.
  let { factId, start = false, count = $bindable() }: { factId: string; start?: boolean; count?: number } = $props()

  const FEW = 5
  const TYPES = [
    { t: 'choose', label: 'Choose' },
    { t: 'spot', label: 'Spot' },
    { t: 'write', label: 'Write' },
  ] as const

  let pool = $state.raw<ExerciseInfo[]>([])
  let all = $state(false)
  let open = $state<string | null>(null)
  const active = $derived(pool.filter((e) => e.status === 'active').length)

  function show(next: ExerciseInfo[]) {
    pool = next
    count = next.filter((e) => e.status === 'active' && e.type !== 'write').length
  }

  async function load() {
    try {
      show(await api.exercises(factId))
    } catch {
      // Offline: the section stays as it was.
    }
  }
  void load()

  async function leaveOut(e: ExerciseInfo, out: boolean) {
    try {
      const x = await api.patchExercise(e.id, out ? { status: 'flagged' } : { status: 'active', needsReview: false })
      show(pool.map((p) => (p.id === x.id ? x : p)))
      session.markStale()
    } catch (err) {
      showToast(errorText(err))
    }
  }

  async function remove(e: ExerciseInfo) {
    try {
      await api.deleteExercise(e.id)
      show(pool.filter((p) => p.id !== e.id))
      session.markStale()
    } catch (err) {
      showToast(errorText(err))
    }
  }

  const empty = { prompt: '', wrong: '', options: '', right: '', explain: '' }
  let type = $state<(typeof TYPES)[number]['t']>('choose')
  let draft = $state({ ...empty })
  let problem = $state('')
  let adding = $state(untrack(() => start))
  let form: HTMLFormElement | undefined = $state()
  let first: HTMLInputElement | undefined = $state()
  const options = $derived(splitOptions(draft.options))
  // The only replacement is the right one.
  const right = $derived(type === 'spot' && options.length === 1 ? options[0]! : options.includes(draft.right) ? draft.right : '')
  const ready = $derived(!!draft.prompt.trim() && (type === 'write' || (!!right && (type === 'choose' || !!draft.wrong.trim()))))
  const hint = $derived(
    count === undefined || count >= 3 ? undefined : count ? `${count} of 3: with three, the card is reviewed by tapping through them` : 'With three or more, the card is reviewed by tapping through them',
  )

  $effect(() => {
    if (untrack(() => start)) form?.scrollIntoView({ block: 'center' })
  })

  async function add(ev: SubmitEvent) {
    ev.preventDefault()
    if (!ready) return
    const c = cleanExercise(
      type === 'write'
        ? { type, prompt: draft.prompt, answer: '', rubric: draft.explain || null }
        : { type, prompt: draft.prompt, answer: right, explain: draft.explain || null, options, wrong: type === 'spot' ? draft.wrong : null },
    )
    if ('error' in c) {
      problem = exerciseProblem(c.error)
      return
    }
    try {
      const r = await api.addExercises(factId, [c.item])
      if (r.duplicates.length) {
        problem = 'This one is already here.'
        return
      }
      show(r.exercises)
      draft = { ...empty }
      problem = ''
      showToast('Exercise added')
      session.markStale()
      // On to the next one.
      await tick()
      first?.focus()
    } catch (err) {
      problem = errorText(err)
    }
  }
</script>

<div class="section-label">Exercises{#if pool.length}&ensp;<span class="n">{active}{pool.length > active ? ` · ${pool.length - active} left out` : ''}</span>{/if}</div>
<div class="group">
  {#each all ? pool : pool.slice(0, FEW) as e (e.id)}
    {@const a = answerLine(e)}
    {@const history = historyLine(e)}
    <div class="row col ex" class:out={e.status === 'flagged'}>
      <button class="head" aria-expanded={open === e.id} onclick={() => (open = open === e.id ? null : e.id)}>
        <span class="grow">
          <span lang={e.type === 'write' ? undefined : 'en'}>{e.prompt}</span>
          <span class="answer">{#if a.was}<s>{a.was}</s>{' '}{/if}{#if a.right}<b>{a.right}</b>{a.rest ? ' · ' : ''}{/if}{a.rest}</span>
          {#if history}<span class="sub" class:look={e.needsReview}>{history}</span>{/if}
        </span>
        <span class="chev" class:on={open === e.id}><Icon name="chevron" size={16} stroke={2} /></span>
      </button>
      {#if open === e.id}
        <div class="more">
          {#if e.explain}<p>{e.explain}</p>{/if}
          <div class="acts">
            <button class="btn small" onclick={() => void leaveOut(e, e.status === 'active')}>{e.status === 'active' ? 'Leave out of reviews' : 'Put back'}</button>
            <ConfirmButton class="btn small danger" confirmLabel="Delete?" onconfirm={() => void remove(e)}><Icon name="trash" size={16} /> Delete</ConfirmButton>
          </div>
        </div>
      {/if}
    </div>
  {/each}
  {#if pool.length > FEW}
    <button class="row all" onclick={() => (all = !all)}>{all ? 'Show fewer' : `Show all ${pool.length}`}</button>
  {/if}
  <Disclosure label="Add an exercise" sub={hint} bind:open={adding}>
    <form class="row col" bind:this={form} onsubmit={add} oninput={() => (problem = '')}>
      <div class="seg" role="tablist" aria-label="Kind of exercise">
        {#each TYPES as x (x.t)}<button type="button" role="tab" aria-selected={type === x.t} class:on={type === x.t} onclick={() => { type = x.t; problem = '' }}>{x.label}</button>{/each}
      </div>
      <label class="field">
        {#if type === 'write'}
          <span class="field-label">Task</span>
          <input bind:this={first} bind:value={draft.prompt} maxlength="500" placeholder="Напиши предложение с …" autocomplete="off" />
        {:else}
          <span class="field-label">Sentence <em>{type === 'choose' ? '___ where the word goes' : 'with one mistake'}</em></span>
          <input bind:this={first} bind:value={draft.prompt} maxlength="500" lang="en" placeholder={type === 'choose' ? 'The backup runs ___ 3 a.m.' : 'His shoes gets wet.'} autocomplete="off" />
        {/if}
      </label>
      {#if type === 'spot'}
        <label class="field">
          <span class="field-label">The mistake <em>as in the sentence</em></span>
          <input bind:value={draft.wrong} lang="en" placeholder="gets" autocomplete="off" autocapitalize="off" />
        </label>
      {/if}
      {#if type !== 'write'}
        <label class="field">
          <span class="field-label">Options <em>with ; between, — for nothing</em></span>
          <input bind:value={draft.options} lang="en" placeholder={type === 'choose' ? 'at; in; on' : 'get; getting'} autocomplete="off" autocapitalize="off" />
        </label>
        <div class="field">
          <span class="field-label" id="right-one">The right one</span>
          <div class="picks" role="radiogroup" aria-labelledby="right-one">
            {#each options as o (o)}
              <button type="button" role="radio" aria-checked={right === o} class:on={right === o} lang="en" onclick={() => (draft.right = o)}>{o}</button>
            {:else}
              <span class="none">Type them above, then tap it here</span>
            {/each}
          </div>
        </div>
      {/if}
      <label class="field">
        <span class="field-label">{type === 'write' ? 'What makes it right' : 'Why'} <em>optional</em></span>
        <input bind:value={draft.explain} maxlength="500" autocomplete="off" />
      </label>
      {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
      <button class="btn primary" type="submit" disabled={!ready}>Add exercise</button>
    </form>
  </Disclosure>
</div>

<style>
  .n {
    font-weight: 400;
    font-variant-numeric: tabular-nums;
  }
  .row.ex {
    gap: 0;
    padding: 0;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 16px;
    min-height: 52px;
    font-size: 15px;
    line-height: 1.4;
    text-align: left;
    transition: background-color var(--t-fast) ease;
  }
  .head:active {
    background-color: var(--surface-2);
    transition-duration: 0ms;
  }
  .head .grow {
    overflow-wrap: anywhere;
  }
  .answer {
    display: block;
    font-size: 14px;
    color: var(--muted);
  }
  .answer b {
    font-weight: 600;
    color: var(--good);
  }
  .answer s {
    color: var(--again);
  }
  .sub {
    font-variant-numeric: tabular-nums;
  }
  .sub.look {
    color: var(--hard);
  }
  /* Left out: it stays in the list, in the quietest ink. */
  .out .head,
  .out .answer,
  .out .answer b,
  .out .answer s {
    color: var(--faint);
  }
  .chev {
    flex: none;
    display: flex;
    color: var(--faint);
    transform: rotate(90deg);
    transition: transform var(--t-fast) var(--ease-out);
  }
  .chev.on {
    transform: rotate(-90deg);
  }
  .more {
    padding: 0 16px 14px;
    animation: rise-sm var(--t-fast) var(--ease-out);
  }
  .more p {
    margin: 0 0 10px;
    font-size: 14px;
    line-height: 1.45;
    color: var(--muted);
    text-wrap: pretty;
  }
  .acts {
    display: flex;
    gap: 8px;
  }
  .all {
    justify-content: center;
    font-weight: 500;
    color: var(--accent);
  }
  form {
    padding-bottom: 16px;
  }
  .picks {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    min-height: 40px;
  }
  .picks button {
    min-width: 44px;
    min-height: 40px;
    padding: 0 12px;
    border-radius: var(--radius-s);
    border: 1px solid var(--border);
    background: var(--surface-2);
    font-size: 15px;
  }
  .picks .on {
    border-color: var(--accent);
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 600;
  }
  .none {
    padding-left: 4px;
    font-size: 14px;
    color: var(--faint);
  }
</style>
