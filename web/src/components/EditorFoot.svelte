<script lang="ts">
  import Icon from './Icon.svelte'

  // The end of an editor: put the card away for good (or back), or delete it.
  let { dropped, ondrop, onremove }: { dropped: boolean; ondrop: (on: boolean) => void; onremove: () => void } = $props()
</script>

<div class="actions">
  {#if dropped}
    <button class="btn" onclick={() => ondrop(false)}><Icon name="undo" size={18} /> Restore</button>
  {:else}
    <button class="btn" onclick={() => ondrop(true)}><Icon name="x" size={18} /> Drop</button>
  {/if}
  <button class="btn danger" onclick={onremove}><Icon name="trash" size={18} /> Delete</button>
</div>
<p>{dropped ? 'Dropped: never shown, and not suggested again.' : 'Drop: never shown again, and not suggested again. Delete removes it with its history.'}</p>

<style>
  .actions {
    display: flex;
    gap: 10px;
    margin-top: 28px;
  }
  .btn {
    flex: 1;
  }
  p {
    margin: 8px 4px 0;
    font-size: 13px;
    color: var(--faint);
    text-wrap: pretty;
  }
</style>
