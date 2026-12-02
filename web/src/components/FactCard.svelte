<script lang="ts">
  import type { FactQueueItem } from '@recall/core'
  import { tick } from 'svelte'
  import CardTags from './CardTags.svelte'
  import CardActions from './CardActions.svelte'
  import Markdown from './Markdown.svelte'

  // One fact's review card: the question, and once revealed the answer
  // under it, both Markdown. The deck is the context marker, like the
  // direction on a word's card. `onedit` opens the fact's editor; offered
  // once the answer shows.
  let { item, revealed, onedit, ondrop, onread }: { item: FactQueueItem; revealed: boolean; onedit?: () => void; ondrop?: () => void; onread?: () => void } = $props()

  const isNew = $derived(item.card.schedule.state === 0)

  let body: HTMLElement | undefined = $state()
  let answer: HTMLElement | undefined = $state()

  // Long answers: bring the start of the answer into view.
  $effect(() => {
    if (!revealed) return
    void tick().then(() => {
      if (!body || !answer) return
      if (answer.offsetTop + 80 > body.clientHeight) body.scrollTo({ top: Math.max(0, answer.offsetTop - 72), behavior: 'smooth' })
    })
  })
</script>

<article class="card" class:revealed>
  <div class="context">
    <span class="kind">Q&amp;A</span>
    <CardTags tags={item.fact.tags} lead={false} />
    {#if isNew}<span class="new">New</span>{/if}
  </div>
  {#if revealed && onedit}
    <CardActions {onedit} {ondrop} {onread} label="Edit this card" />
  {/if}
  <div class="body" bind:this={body}>
    <div class="question"><Markdown source={item.fact.front} /></div>
    {#if revealed}
      <div class="answer reveal-in" bind:this={answer}>
        <hr class="divider" />
        <Markdown source={item.fact.back} />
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
  }
  .kind {
    font: 600 11px/1.25 var(--mono);
    letter-spacing: 0.03em;
    padding: 2px 6px;
    border-radius: 4px;
    color: var(--text);
    background: var(--surface-2);
    border: 1px solid var(--border);
  }
  .new {
    margin-left: 2px;
    padding: 2px 6px;
    border-radius: 4px;
    font: 600 10.5px/1.2 var(--mono);
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--c-new);
    background: color-mix(in srgb, var(--c-new) 12%, var(--surface));
    border: 1px solid color-mix(in srgb, var(--c-new) 24%, transparent);
  }

  /* The question sits a little way down and stays put when the answer
     appears beneath it. Prose reads left-aligned. */
  .body {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
    display: flex;
    flex-direction: column;
    padding: 14px 22px 44px;
  }
  .body::before {
    content: '';
    flex: 0 1 10%;
  }
  .question {
    font-family: var(--font-display);
    font-size: 20px;
    line-height: 1.36;
    font-weight: 600;
    letter-spacing: -0.016em;
    text-wrap: balance;
    overflow-wrap: anywhere;
  }
  .divider {
    width: 100%;
    height: 1px;
    border: 0;
    background: var(--border);
    margin: 20px 0 18px;
  }
  .revealed .divider {
    animation: draw var(--t-slow) var(--ease-out) both;
  }
  @keyframes draw {
    from {
      transform: scaleX(0.2);
      opacity: 0;
    }
  }
  .answer {
    font-size: 17px;
    line-height: 1.5;
  }

  .question :global(code) {
    font-weight: 500;
  }

  .reveal-in {
    animation: rise-sm var(--t-fast) var(--ease-out) both;
  }
</style>
