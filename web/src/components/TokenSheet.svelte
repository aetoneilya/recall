<script lang="ts">
  import type { NewToken } from '../lib/types.ts'
  import CopyBlock from './CopyBlock.svelte'
  import Sheet from './Sheet.svelte'

  // A new token's secret, shown this once: it closes only by its button.
  let { created, mcpUrl, onclose }: { created: NewToken; mcpUrl: string; onclose: () => void } = $props()

  const command = $derived(`claude mcp add --transport http mnemosyne ${mcpUrl} --header "Authorization: Bearer ${created.secret}"`)
</script>

<Sheet title="Token created">
  <p class="lead">Copy it now: it won't be shown again.</p>
  <div class="group">
    <div class="row col">
      <span>{created.token.name}</span>
      <CopyBlock text={created.secret} label="Copy token" />
    </div>
    <div class="row col">
      <span>For Claude Code <span class="sub">Run this in a terminal</span></span>
      <CopyBlock text={command} label="Copy command" />
    </div>
  </div>
  <button class="btn primary block done" onclick={onclose}>Done</button>
</Sheet>

<style>
  .lead {
    margin: 0 0 16px;
    font-size: 15px;
    color: var(--muted);
  }
  .row {
    padding-block: 12px 14px;
  }
  .done {
    margin-top: 20px;
  }
</style>
