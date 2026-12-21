<script lang="ts">
  import { answerDiff, formsLine, wordFace, type AnswerCheck, type WordQueueItem } from '@recall/core'
  import { tick } from 'svelte'
  import { markTerm } from '../lib/mark.ts'
  import CardTags from './CardTags.svelte'
  import CardActions from './CardActions.svelte'
  import SpeakButton from './SpeakButton.svelte'
  import { canSay } from '../lib/say.ts'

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
  const isNew = $derived(item.card.schedule.state === 0)
  const [target, native] = $derived(langs)
  const dirLabel = $derived(forward ? `${target.toUpperCase()} → ${native.toUpperCase()}` : `${native.toUpperCase()} → ${target.toUpperCase()}`)
  const ipa = (s: string | null) => (s ? `/${s}/` : '')
  // An irregular verb's past · participle, on the revealed side (absent on
  // words cached before the server sent them).
  const forms = $derived(item.word.forms ? formsLine(item.word.forms) : null)
  // The front example with its blank as a separate piece.
  const blankParts = $derived(f.front.example ? f.front.example.split('___') : [])
  const diff = $derived(check && check.verdict !== 'exact' && check.verdict !== 'empty' && check.matched ? answerDiff(typed, check.matched) : null)
  const verdictText = $derived(
    check ? { exact: 'Correct', close: check.distance ? 'Almost — a typo' : 'Almost', wrong: 'Not quite', empty: "Didn't know" }[check.verdict] : '',
  )

  // The back shows one example; the rest and the note open in place.
  const extra = $derived(item.word.examples.slice(1))
  let more = $state(false)
  const moreText = $derived(
    [extra.length ? `+${extra.length} ${extra.length === 1 ? 'example' : 'examples'}` : '', f.back.note ? 'note' : ''].filter(Boolean).join(' · '),
  )

  let body: HTMLElement | undefined = $state()
  let answer: HTMLElement | undefined = $state()

  // Long cards: bring the answer into view instead of leaving it below the fold.
  $effect(() => {
    if (!revealed) return
    void tick().then(() => {
      if (!body || !answer) return
      if (answer.offsetTop + 80 > body.clientHeight) body.scrollTo({ top: Math.max(0, answer.offsetTop - 72), behavior: 'smooth' })
    })
  })
</script>

{#snippet example(text: string, translation: string | null)}
  <div class="example reveal-in">
    <p lang={target}>
      {#each markTerm(text, item.word.term, item.word.forms) as p, i (i)}{#if p.hit}<b>{p.text}</b>{:else}{p.text}{/if}{/each}
    </p>
    {#if translation}<p class="ex-tr" lang={native}>{translation}</p>{/if}
  </div>
{/snippet}

<article class="card" class:revealed>
  <div class="context">
    <span class="dir" aria-label={forward ? 'Recognise: English to Russian' : 'Recall: Russian to English'}>{dirLabel}</span>
    <CardTags tags={item.word.tags} max={2} />
    {#if isNew}<span class="new">New</span>{/if}
  </div>
  {#if revealed && onedit}
    <CardActions {onedit} {ondrop} label="Edit “{item.word.term}”" />
  {/if}
  <div class="body" bind:this={body}>
    {#if forward}
      <div class="front">
        <h2 class="term" lang={target}>{f.front.term}</h2>
        {#if f.front.ipa || f.front.posLabel || canSay()}
          <p class="sub">
            <SpeakButton term={item.word.term} lang={target} ipa={item.word.ipa} />
            {#if f.front.ipa}<span class="ipa" lang={target}>{ipa(f.front.ipa)}</span>{/if}
            {#if f.front.posLabel}<span class="pos">{f.front.posLabel}</span>{/if}
          </p>
        {/if}
        {#if revealed && forms}<p class="forms reveal-in" lang={target}>{forms}</p>{/if}
      </div>
    {:else}
      <div class="front">
        <h2 class="prompt" lang={native}>{f.front.translations[0]}</h2>
        {#if f.front.translations.length > 1}<p class="others" lang={native}>{f.front.translations.slice(1).join(', ')}</p>{/if}
        {#if f.front.posLabel}<p class="sub"><span class="pos">{f.front.posLabel}</span></p>{/if}
        {#if f.front.example}
          <p class="cloze" lang={target}>
            {#each blankParts as part, i (i)}{#if i > 0}<span class="blank" aria-label="blank">{revealed && check?.verdict === 'exact' ? '✓' : '…'}</span>{/if}{part}{/each}
          </p>
        {:else if f.front.exampleTranslation}
          <p class="cloze hint" lang={native}>{f.front.exampleTranslation}</p>
        {/if}
      </div>
    {/if}

    {#if revealed}
      <div class="answer reveal-in" bind:this={answer}>
        {#if check}
          <div class="verdict" data-verdict={check.verdict}>
            <span class="pill">{verdictText}</span>
            {#if diff}
              <div class="diff" aria-label="Your answer compared with the correct one">
                <p class="yours"><span class="lbl">You</span><span class="txt">{#each diff.input as p, i (i)}{#if p.same}{p.text}{:else}<mark class="bad">{p.text}</mark>{/if}{/each}</span></p>
                <p class="right"><span class="lbl">Answer</span><span class="txt">{#each diff.expected as p, i (i)}{#if p.same}{p.text}{:else}<mark class="fix">{p.text}</mark>{/if}{/each}</span></p>
              </div>
            {:else if check.verdict === 'exact' && check.matched && forward && check.matched !== f.back.translations[0]}
              <span class="matched">{check.matched}</span>
            {/if}
          </div>
        {/if}
        <hr />
        {#if forward}
          <p class="main-tr" lang={native}>{f.back.translations[0]}</p>
          {#if f.back.translations.length > 1}<p class="others" lang={native}>{f.back.translations.slice(1).join(', ')}</p>{/if}
          {#if f.back.example}{@render example(f.back.example, f.back.exampleTranslation)}{/if}
        {:else}
          <h2 class="term back" lang={target}>{f.back.term}</h2>
          {#if f.back.ipa || canSay()}
            <p class="sub">
              <SpeakButton term={item.word.term} lang={target} ipa={item.word.ipa} />
              {#if f.back.ipa}<span class="ipa" lang={target}>{ipa(f.back.ipa)}</span>{/if}
            </p>
          {/if}
          {#if forms}<p class="forms" lang={target}>{forms}</p>{/if}
          {#if f.back.example}{@render example(f.back.example, f.back.exampleTranslation)}{/if}
        {/if}
        {#if more}
          {#each extra as ex, i (i)}{@render example(ex.text, ex.translation)}{/each}
          {#if f.back.note}<p class="note reveal-in" lang={native}>{f.back.note}</p>{/if}
        {:else if moreText}
          <button class="more reveal-in" onclick={(e) => (e.stopPropagation(), (more = true))}>{moreText} <span aria-hidden="true">▾</span></button>
        {/if}
      </div>
    {/if}
  </div>
</article>

<style>
  .card {
    position: relative;
    height: 100%;
    display: flex;
    flex-direction: column;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    overflow: hidden;
  }
  .context {
    flex: none;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 7px;
    /* Room on the right for the corner buttons, so nothing shifts on reveal. */
    padding: 13px 92px 12px var(--ctx-left, 18px);
    border-bottom: 1px solid var(--ctx-border, transparent);
    background: var(--ctx-bg, transparent);
    font-size: 13px;
    line-height: 18px;
    color: var(--muted);
    transition: padding-left var(--t-fast) var(--ease-out);
  }
  .dir {
    font: 600 11px/1.2 var(--mono);
    letter-spacing: 0.04em;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .new {
    margin-left: 2px;
    padding: 2px 6px;
    border-radius: 4px;
    font: 600 10px/1.15 var(--mono);
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--c-new);
    background: color-mix(in srgb, var(--c-new) 12%, var(--surface));
  }

  /* The word sits a fifth of the way down and stays put when the answer
     appears beneath it. */
  .body {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
    display: flex;
    flex-direction: column;
    text-align: var(--word-align, center);
    padding: 14px 22px 44px;
  }
  .body::before {
    content: '';
    flex: 0 1 20%;
  }
  p,
  h2 {
    margin: 0;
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
  .prompt {
    font-size: 29px;
    letter-spacing: -0.02em;
  }
  .term.back {
    font-size: 29px;
    letter-spacing: -0.02em;
  }
  .sub {
    margin-top: 9px;
    display: flex;
    justify-content: center;
    align-items: baseline;
    gap: 10px;
    color: var(--muted);
  }
  .ipa {
    font: 400 15px/1.3 var(--mono);
    letter-spacing: 0;
  }
  /* Irregular verb forms under the IPA / part of speech: small, muted. */
  .forms {
    margin-top: 6px;
    font: 500 13.5px/1.35 var(--mono);
    color: var(--muted);
  }
  .pos {
    font: italic 400 16px/1.3 var(--font-serif);
    color: var(--faint);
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
    text-wrap: pretty;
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
    font-family: var(--mono);
    font-size: 0.88em;
    color: var(--mark);
    background: var(--mark-soft);
    box-shadow: inset 0 0 0 1px var(--mark-ring);
    font-weight: 600;
    line-height: 1.4;
  }

  hr {
    width: var(--rule-width, 100%);
    height: 1px;
    border: 0;
    background: var(--border);
    margin: 22px auto 20px;
  }
  .revealed hr {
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
    font-size: 24px;
    font-weight: 500;
    line-height: 1.3;
    letter-spacing: -0.015em;
    text-wrap: balance;
  }
  /* One example on a calm editorial inset with a left accent rule. */
  .example {
    margin-top: 18px;
    padding: 10px 14px;
    border-radius: 3px var(--radius-s) var(--radius-s) 3px;
    background: color-mix(in srgb, var(--text) 3.8%, var(--surface));
    border-left: 2.5px solid color-mix(in srgb, var(--mark) 72%, transparent);
    text-align: left;
    font-size: 15px;
    line-height: 1.5;
    text-wrap: pretty;
  }
  .example + .example {
    margin-top: 8px;
  }
  /* Staggered after the answer: 40ms, at most two. */
  .answer :global(.example.reveal-in) {
    animation-delay: 40ms;
  }
  .more.reveal-in {
    animation-delay: 80ms;
  }
  .more {
    position: relative;
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    margin-top: 12px;
    padding: 5px 11px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--text) 4.5%, var(--surface));
    font-size: 13px;
    font-weight: 500;
    color: var(--muted);
    text-align: left;
  }
  .more::after {
    content: '';
    position: absolute;
    inset: -7px -4px;
  }
  .example b {
    font-weight: 650;
    color: var(--text);
  }
  .ex-tr {
    margin-top: 3px;
    font-size: 14.5px;
    color: var(--muted);
  }
  .note {
    margin-top: 14px;
    font: italic 400 15px/1.45 var(--font-serif);
    color: var(--muted);
    text-align: left;
    text-wrap: pretty;
  }

  /* Typed answer: a verdict that suggests the rating, and the letters that differ. */
  .verdict {
    --c: var(--muted);
    --cb: var(--surface-2);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    margin-top: 18px;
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
    border-radius: 11px;
    font-size: 13px;
    font-weight: 650;
    color: var(--c);
    background: var(--cb);
  }
  .matched {
    font-size: 15px;
    color: var(--muted);
  }
  /* Two aligned rows: label | text. */
  .diff {
    display: grid;
    grid-template-columns: auto auto;
    justify-content: center;
    align-items: baseline;
    gap: 4px 10px;
    font-size: 19px;
    line-height: 1.3;
    letter-spacing: 0.01em;
  }
  .diff p {
    display: contents;
  }
  .lbl {
    text-align: right;
    font-size: 12px;
    font-weight: 500;
    color: var(--faint);
    letter-spacing: 0;
  }
  .txt {
    text-align: left;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .yours .txt {
    color: var(--muted);
  }
  mark {
    border-radius: 3px;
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
    font-weight: 650;
  }

  /* The reveal: the answer rises into place under the question. */
  .reveal-in {
    animation: rise-sm var(--t-fast) var(--ease-out) both;
  }
</style>
