<script lang="ts">
  import { tagLabel } from '../lib/tagTree.ts'

  // A study card's tags in its context line, each by its last part
  // ("Books/Wuthering Heights" → "Wuthering Heights"): the first, then "+N",
  // cut short rather than wrapped. `claude` is for filtering only, so it
  // isn't shown.
  let { tags, max = 1 }: { tags: string[]; max?: number } = $props()
  const shown = $derived(tags.filter((t) => t !== 'claude'))
</script>

{#each shown.slice(0, max) as t (t)}
  <span class="sep" aria-hidden="true">·</span><span class="tag">{tagLabel(t).leaf}</span>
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
