<script lang="ts">
  import Icon from './Icon.svelte'

  // A search field over what it filters. ✕ empties it; the keyboard goes away
  // with its own Search key, or as soon as the results are dragged.
  let {
    value = $bindable(''),
    placeholder,
    label = 'Search',
    autofocus = false,
  }: { value?: string; placeholder: string; label?: string; autofocus?: boolean } = $props()

  let input: HTMLInputElement | undefined = $state()

  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.isComposing) input?.blur()
  }
  function ontouchmove(e: TouchEvent) {
    if (e.target !== input && document.activeElement === input) input?.blur()
  }
</script>

<svelte:document {ontouchmove} />

<div class="searchbox">
  <Icon name="search" size={18} />
  <!-- svelte-ignore a11y_autofocus -->
  <input bind:this={input} type="search" bind:value {onkeydown} {placeholder} {autofocus} autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label={label} />
  {#if value}
    <!-- The keyboard stays as it was: up while typing, down after. -->
    <button type="button" onclick={() => (value = '')} onmousedown={(e) => e.preventDefault()} aria-label="Clear the search"><Icon name="x" size={16} stroke={2.2} /></button>
  {/if}
</div>

<style>
  button {
    flex: none;
    width: 44px;
    height: 100%;
    margin-right: -12px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--muted);
  }
</style>
