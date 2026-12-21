<script lang="ts">
  import { cardTags } from '../lib/tagTree.ts'

  // A study card's tags in its context line, each by its last part
  // ("Books/Wuthering Heights" → "Wuthering Heights"): the first, then "+N",
  // cut short rather than wrapped.
  let { tags, max = 1 }: { tags: string[]; max?: number } = $props()
  const shown = $derived(cardTags(tags))
</script>

{#each shown.slice(0, max) as t, i (i)}
  <span class="sep" aria-hidden="true">·</span><span class="tag">{t}</span>
{/each}
{#if shown.length > max}<span class="more">+{shown.length - max}</span>{/if}

<style>
  .tag {
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .sep,
  .more {
    flex: none;
  }
</style>
