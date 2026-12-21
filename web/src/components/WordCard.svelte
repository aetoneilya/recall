<script lang="ts">
  import { formsLine, wordFace, type AnswerCheck, type DiffPart, type WordQueueItem } from '@recall/core'
  import { tick } from 'svelte'
  import { markTerm } from '../lib/mark.ts'
  import { bottomIn } from '../lib/offset.ts'
  import { reducedMotion } from '../lib/throw.ts'
  import { verdict } from '../lib/verdict.ts'
  import CardActions from './CardActions.svelte'
  import CardFrame from './CardFrame.svelte'
  import CardTags from './CardTags.svelte'
  import Icon from './Icon.svelte'
  import SpeakButton from './SpeakButton.svelte'

  // One review card, faces from core.wordFace(). `typed` / `check`: the
  // learner's typed answer and its verdict, shown above the answer.
  // `onedit`: opens the word's editor; offered once the answer shows, which
  // is when a wrong translation gets noticed.
  let {
    item,
    revealed,
    typed = '',
    check = null,
    langs = ['en', 'ru'],
    onedit,
    ondrop,
  }: { item: WordQueueItem; revealed: boolean; typed?: string; check?: AnswerCheck | null; langs?: [string, string]; onedit?: () => void; ondrop?: () => void } = $props()

  const f = $derived(wordFace(item.word, item.card.direction))
  const forward = $derived(item.card.direction === 'forward')
  const [target, native] = $derived(langs)
  const dirLabel = $derived(forward ? `${target.toUpperCase()} → ${native.toUpperCase()}` : `${native.toUpperCase()} → ${target.toUpperCase()}`)
  // An irregular verb's past · participle, on the revealed side (absent on
  // words cached before the server sent them).
  const forms = $derived(item.word.forms ? formsLine(item.word.forms) : null)
  // The reverse front's sentence: its blanks are the term, filled in where
  // they are once the answer shows.
  const cloze = $derived(!forward && f.front.example && f.back.example ? markTerm(f.back.example, item.word.term, item.word.forms) : null)

  const seen = $derived(verdict(typed, check, (forward ? f.back.translations[0] : f.back.term) ?? ''))
  const verdictText = $derived(
    check ? { exact: 'Correct', close: check.distance ? 'Almost — a typo' : 'Almost', wrong: 'Not quite', empty: "Didn't know" }[check.verdict] : '',
  )

  // The back shows one example; the rest and the note open in place.
  const extra = $derived(item.word.examples.slice(1))
  let more = $state(false)
  const moreText = $derived(
    extra.length ? `+${extra.length} ${extra.length === 1 ? 'example' : 'examples'}${f.back.note ? ' · note' : ''}` : f.back.note ? 'Note' : '',
  )

  let body: HTMLElement | undefined = $state()
  let key: HTMLElement | undefined = $state()

  // The answer itself has to be in sight: where there is little room (a long
  // question, the keyboard up) the card scrolls, just enough to show it.
  $effect(() => {
    if (!revealed) return
    void tick().then(() => {
      if (!body || !key) return
      const over = bottomIn(key, body) + 16 - body.clientHeight
      if (over > 0) body.scrollTo({ top: over, behavior: reducedMotion() ? 'auto' : 'smooth' })
    })
  })
</script>

{#snippet marked(parts: DiffPart[], cls: 'bad' | 'fix')}{#each parts as p, i (i)}{#if p.same}{p.text}{:else}<mark class={cls}>{p.text}</mark>{/if}{/each}{/snippet}

{#snippet ipa(text: string | null)}
  <SpeakButton term={item.word.term} lang={target} ipa={item.word.ipa}>
    {#if text}<span class="ipa" lang={target}>/{text}/</span>{/if}
  </SpeakButton>
{/snippet}

{#snippet example(text: string, translation: string | null)}
  <div class="example reveal-in">
    <p lang={target}>
      {#each markTerm(text, item.word.term, item.word.forms) as p, i (i)}{#if p.hit}<b>{p.text}</b>{:else}{p.text}{/if}{/each}
    </p>
    {#if translation}<p class="ex-tr" lang={native}>{translation}</p>{/if}
  </div>
{/snippet}

<CardFrame {revealed} lead={forward ? 0.18 : 0.12} fresh={item.card.schedule.state === 0} bind:body>
  {#snippet context()}
    <span class="dir" aria-label={forward ? 'Recognise: English to Russian' : 'Recall: Russian to English'}>{dirLabel}</span>
    <CardTags tags={item.word.tags} />
  {/snippet}
  {#snippet corner()}
    {#if revealed && onedit}<CardActions {onedit} {ondrop} label="Edit “{item.word.term}”" />{/if}
  {/snippet}

  <div class="word">
    <div class="front">
      {#if forward}
        <h2 class="term" lang={target}>{f.front.term}</h2>
        <div class="sub">
          {@render ipa(f.front.ipa)}
          {#if f.front.posLabel}<span class="pos">{f.front.posLabel}</span>{/if}
        </div>
        {#if revealed && forms}<p class="forms reveal-in" lang={target}>{forms}</p>{/if}
      {:else}
        <h2 class="prompt" lang={native}>{f.front.translations[0]}</h2>
        {#if f.front.posLabel || f.front.translations.length > 1}
          <p class="others">{#if f.front.posLabel}<span class="pos">{f.front.posLabel}</span>{' '}{/if}<span lang={native}>{f.front.translations.slice(1).join(', ')}</span></p>
        {/if}
        {#if cloze}
          <p class="cloze" lang={target}>
            {#each cloze as p, i (i)}{#if p.hit}<span class="blank" class:filled={revealed} aria-label={revealed ? undefined : 'blank'}>{revealed ? p.text : '…'}</span>{:else}{p.text}{/if}{/each}
          </p>
          {#if revealed && f.back.exampleTranslation}<p class="ex-tr reveal-in" lang={native}>{f.back.exampleTranslation}</p>{/if}
        {:else if f.front.exampleTranslation}
          <p class="cloze hint" lang={native}>{f.front.exampleTranslation}</p>
        {/if}
      {/if}
    </div>

    {#if revealed}
      <div class="answer reveal-in">
        {#if check}
          <div class="verdict" data-verdict={check.verdict}>
            <span class="pill">{verdictText}</span>
            {#if seen.typed}<span class="typed" aria-label="You typed {typed}">{@render marked(seen.typed, 'bad')}</span>{/if}
            {#if seen.other}<span class="other">{#if seen.typed}<span aria-hidden="true">→ </span>{/if}{@render marked(seen.other, 'fix')}</span>{/if}
          </div>
        {/if}
        <hr />
        <div class="key" bind:this={key}>
          {#if forward}
            <p class="main-tr" lang={native}>{@render marked(seen.answer, 'fix')}</p>
            {#if f.back.translations.length > 1}<p class="others" lang={native}>{f.back.translations.slice(1).join(', ')}</p>{/if}
          {:else}
            <h2 class="term back" lang={target}>{@render marked(seen.answer, 'fix')}</h2>
            <div class="sub">{@render ipa(f.back.ipa)}</div>
            {#if forms}<p class="forms" lang={target}>{forms}</p>{/if}
          {/if}
        </div>
        <!-- The reverse card's sentence is already there, filled in. -->
        {#if f.back.example && !cloze}{@render example(f.back.example, f.front.exampleTranslation ? null : f.back.exampleTranslation)}{/if}
        {#if more}
          {#each extra as ex, i (i)}{@render example(ex.text, ex.translation)}{/each}
          {#if f.back.note}<p class="note reveal-in" lang={native}>{f.back.note}</p>{/if}
        {:else if moreText}
          <button class="more reveal-in" onclick={(e) => (e.stopPropagation(), (more = true))}>{moreText} <Icon name="chevron" size={12} stroke={2.4} /></button>
        {/if}
      </div>
    {/if}
  </div>
</CardFrame>

<style>
  .word {
    display: flex;
    flex-direction: column;
    text-align: var(--word-align, center);
  }
  .answer {
    display: flex;
    flex-direction: column;
  }
  p,
  h2 {
    margin: 0;
  }
  .dir {
    flex: none;
    font-weight: 600;
    letter-spacing: 0.01em;
  }
  .term,
  .prompt {
    font-family: var(--font-word);
    font-size: var(--word-size, 35px);
    line-height: 1.12;
    font-weight: var(--word-weight, 650);
    letter-spacing: var(--word-track, -0.028em);
    text-wrap: balance;
    overflow-wrap: anywhere;
  }
  .prompt,
  .term.back {
    font-size: 29px;
    letter-spacing: -0.02em;
  }
  .sub {
    margin-top: 11px;
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 9px;
    color: var(--muted);
  }
  /* The system face: SF Pro draws every IPA glyph, a mono one falls back. */
  .ipa {
    font-size: 16px;
    line-height: 1.3;
    letter-spacing: 0.01em;
    overflow-wrap: anywhere;
  }
  /* Irregular verb forms under the IPA: small, muted. */
  .forms {
    margin-top: 8px;
    font-size: 15px;
    line-height: 1.35;
    color: var(--muted);
  }
  .pos {
    font: italic 400 16px/1.3 var(--font-serif);
    color: var(--muted);
  }
  .others {
    margin-top: 6px;
    font-size: 16px;
    line-height: 1.4;
    color: var(--muted);
    text-wrap: balance;
  }
  .cloze {
    margin-top: 22px;
    font-size: 17px;
    line-height: 1.55;
    text-wrap: balance;
  }
  .cloze.hint {
    color: var(--muted);
    font-size: 16px;
  }
  .blank {
    display: inline-block;
    min-width: 2.6em;
    padding: 0 0.5em;
    margin: 0 0.1em;
    border-radius: 5px;
    font-size: 0.94em;
    font-weight: 600;
    line-height: 1.4;
    color: var(--mark);
    background: var(--mark-soft);
    box-shadow: inset 0 0 0 1px var(--mark-ring);
  }
  .blank.filled {
    display: inline;
    padding: 0.08em 0.3em;
    margin: 0;
    font-size: 1em;
    -webkit-box-decoration-break: clone;
    box-decoration-break: clone;
    box-shadow: none;
  }

  hr {
    width: var(--rule-width, 100%);
    height: 1px;
    border: 0;
    background: var(--border);
    margin: 20px auto 18px;
    animation: draw var(--t-slow) var(--ease-out) both;
  }
  @keyframes draw {
    from {
      transform: scaleX(0.2);
      opacity: 0;
    }
  }
  .main-tr {
    font-family: var(--font-word);
    font-size: 25px;
    font-weight: 550;
    line-height: 1.28;
    letter-spacing: -0.016em;
    text-wrap: balance;
  }
  /* One example on a quiet inset. */
  .example {
    margin-top: 18px;
    padding: 11px 14px 12px;
    border-radius: var(--radius-m);
    background: color-mix(in srgb, var(--text) 4%, var(--surface));
    text-align: left;
    font-size: 15.5px;
    line-height: 1.48;
    text-wrap: pretty;
  }
  .example + .example {
    margin-top: 8px;
  }
  /* Staggered after the answer: 40ms, at most two. */
  .answer .example.reveal-in {
    animation-delay: 40ms;
  }
  .more.reveal-in {
    animation-delay: 80ms;
  }
  .more {
    position: relative;
    align-self: center;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    min-height: 30px;
    margin-top: 14px;
    padding: 4px 10px 4px 12px;
    border-radius: 999px;
    font-size: 13.5px;
    font-weight: 500;
    color: var(--muted);
  }
  .more :global(svg) {
    transform: rotate(90deg);
  }
  .more::after {
    content: '';
    position: absolute;
    inset: -7px -4px;
  }
  .more:active {
    background: var(--accent-soft);
    color: var(--accent);
  }
  .example b {
    font-weight: 650;
    color: var(--text);
  }
  .ex-tr {
    margin-top: 3px;
    font-size: 15px;
    line-height: 1.45;
    color: var(--muted);
    text-wrap: balance;
  }
  .example .ex-tr {
    text-wrap: pretty;
  }
  .note {
    margin-top: 14px;
    font: italic 400 16px/1.45 var(--font-serif);
    color: var(--muted);
    text-align: left;
    text-wrap: pretty;
  }

  /* Typed answer: a verdict that suggests the rating, then what was typed
     with the wrong letters struck; the right ones are lit in the answer. */
  .verdict {
    --c: var(--muted);
    --cb: var(--surface-2);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 6px 10px;
    margin-top: 18px;
    font-size: 17px;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  .verdict[data-verdict='exact'] {
    --c: var(--good);
    --cb: var(--good-bg);
  }
  .verdict[data-verdict='close'] {
    --c: var(--hard);
    --cb: var(--hard-bg);
  }
  .verdict[data-verdict='wrong'] {
    --c: var(--again);
    --cb: var(--again-bg);
  }
  .pill {
    padding: 3px 10px;
    border-radius: 999px;
    font-size: 13px;
    font-weight: 650;
    color: var(--c);
    background: var(--cb);
  }
  .typed,
  .other {
    min-width: 0;
    color: var(--muted);
  }
  mark {
    border-radius: 4px;
    padding: 0 1px;
  }
  mark.bad {
    color: var(--again);
    background: var(--again-bg);
    text-decoration: line-through;
    text-decoration-thickness: 1.5px;
  }
  mark.fix {
    color: var(--good);
    background: var(--good-bg);
  }

  /* The reveal: the answer rises into place under the question. */
  .reveal-in {
    animation: rise-sm var(--t-fast) var(--ease-out) both;
  }
</style>
