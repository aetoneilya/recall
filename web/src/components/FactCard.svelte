<script lang="ts">
  import type { FactQueueItem } from '@recall/core'
  import { tick } from 'svelte'
  import { reducedMotion } from '../lib/throw.ts'
  import CardActions from './CardActions.svelte'
  import CardFrame from './CardFrame.svelte'
  import CardTags from './CardTags.svelte'
  import Markdown from './Markdown.svelte'

  // One fact's review card: the question, and once revealed the answer
  // under it, both Markdown. The deck is the context marker, like the
  // direction on a word's card. `onedit` opens the fact's editor; offered
  // once the answer shows.
  let { item, revealed, onedit, ondrop, onread }: { item: FactQueueItem; revealed: boolean; onedit?: () => void; ondrop?: () => void; onread?: () => void } = $props()

  let body: HTMLElement | undefined = $state()
  let answer: HTMLElement | undefined = $state()

  // Long answers: bring the start of the answer into view.
  $effect(() => {
    if (!revealed) return
    void tick().then(() => {
      if (!body || !answer) return
      if (answer.offsetTop + 80 > body.clientHeight) body.scrollTo({ top: Math.max(0, answer.offsetTop - 72), behavior: reducedMotion() ? 'auto' : 'smooth' })
    })
  })
</script>

<CardFrame {revealed} lead={0.07} fresh={item.card.schedule.state === 0} bind:body>
  {#snippet context()}
    <span class="kind">Q&amp;A</span>
    <CardTags tags={item.fact.tags} />
  {/snippet}
  {#snippet corner()}
    {#if revealed && onedit}<CardActions {onedit} {ondrop} {onread} label="Edit this card" />{/if}
  {/snippet}

  <div class="question"><Markdown source={item.fact.front} /></div>
  {#if revealed}
    <div class="answer reveal-in" bind:this={answer}>
      <hr />
      <Markdown source={item.fact.back} />
    </div>
  {/if}
</CardFrame>

<style>
  .kind {
    flex: none;
    font-weight: 600;
  }
  /* Prose reads left-aligned. */
  .question {
    font-family: var(--font-display);
    font-size: 20px;
    line-height: 1.36;
    font-weight: 600;
    letter-spacing: -0.016em;
    text-wrap: balance;
    overflow-wrap: anywhere;
  }
  hr {
    width: 100%;
    height: 1px;
    border: 0;
    background: var(--border);
    margin: 20px 0 18px;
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
