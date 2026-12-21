<script lang="ts">
  import { showToast } from '../lib/toast.svelte.ts'
  import Icon from './Icon.svelte'

  // Something to paste elsewhere: one tap copies it, a long press selects it.
  let { text, label }: { text: string; label: string } = $props()

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      showToast('Copied')
    } catch {
      showToast('Copy failed — select the text instead')
    }
  }
</script>

<code>{text}</code>
<button class="btn small" onclick={copy}><Icon name="copy" size={16} /> {label}</button>

<style>
  code {
    display: block;
    padding: 10px 12px;
    border-radius: 8px;
    background: var(--code-bg);
    font-family: var(--mono);
    font-size: 12.5px;
    line-height: 1.5;
    overflow-wrap: anywhere;
    -webkit-user-select: all;
    user-select: all;
  }
  .btn {
    align-self: flex-start;
  }
</style>
