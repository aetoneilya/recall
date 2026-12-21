<script lang="ts">
  import { api } from '../lib/app.svelte.ts'
  import { relTime, shortDate } from '../lib/settings.ts'
  import { errorText, showToast } from '../lib/toast.svelte.ts'
  import type { ApiToken, NewToken } from '../lib/types.ts'
  import ConfirmButton from './ConfirmButton.svelte'
  import CopyBlock from './CopyBlock.svelte'
  import Icon from './Icon.svelte'

  // How Claude gets to the decks: the connector's address for claude.ai,
  // personal tokens for Claude Code and scripts. `tokens`: whether they can be
  // managed here — the server refuses it to a bearer (a leaked token must not
  // mint more). The secret of a new one is shown once, by the screen.
  let { mcpUrl, manageTokens, oncreated }: { mcpUrl: string; manageTokens: boolean; oncreated: (t: NewToken) => void } = $props()

  let tokens = $state<ApiToken[] | null>(null)
  let error = $state('')
  let requested = false
  $effect(() => {
    if (!manageTokens || requested) return
    requested = true
    void load()
  })

  async function load() {
    error = ''
    try {
      tokens = await api.tokens()
    } catch (e) {
      error = errorText(e)
    }
  }

  let naming = $state(false)
  let name = $state('')
  let creating = $state(false)

  function startNaming() {
    naming = true
    name = ''
  }

  async function create(e: SubmitEvent) {
    e.preventDefault()
    if (!name.trim() || creating) return
    creating = true
    try {
      const t = await api.createToken(name.trim())
      tokens = [t.token, ...(tokens ?? [])]
      naming = false
      oncreated(t)
    } catch (err) {
      showToast(errorText(err))
    } finally {
      creating = false
    }
  }

  async function revoke(t: ApiToken) {
    const before = tokens
    tokens = (tokens ?? []).filter((x) => x.id !== t.id)
    try {
      await api.deleteToken(t.id)
      showToast(`Revoked “${t.name}”`)
    } catch (e) {
      tokens = before
      showToast(`Not revoked: ${errorText(e)}`)
    }
  }
</script>

<div class="row col">
  <span>claude.ai <span class="sub">Settings → Connectors → Add custom connector, with this address. It confirms in Telegram, no token needed.</span></span>
  <CopyBlock text={mcpUrl} label="Copy address" />
</div>
{#if manageTokens}
  <div class="row">
    <span class="grow">Claude Code and scripts <span class="sub">They sign in with a token. It acts as you: revoke the ones you no longer use.</span></span>
  </div>
  {#if error}
    <div class="row">
      <span class="grow">Couldn't load your tokens <span class="sub">{error}</span></span>
      <button class="btn small" onclick={load}>Retry</button>
    </div>
  {:else if tokens === null}
    <div class="row loading" aria-label="Loading"><span class="skel" style="width: 40%"></span><span class="skel" style="width: 62%; height: 10px"></span></div>
  {:else}
    {#each tokens as t (t.id)}
      <div class="row">
        <span class="grow">
          <span class="name">{t.name}</span>
          <span class="sub">Created {shortDate(t.createdAt)} · {t.lastUsedAt ? `used ${relTime(t.lastUsedAt)}` : 'never used'}</span>
        </span>
        <ConfirmButton class="btn danger small" confirmLabel="Revoke?" onconfirm={() => revoke(t)}>Revoke</ConfirmButton>
      </div>
    {/each}
    {#if naming}
      <form class="row" onsubmit={create}>
        <!-- svelte-ignore a11y_autofocus -->
        <input autofocus bind:value={name} onkeydown={(e) => e.key === 'Escape' && (naming = false)} placeholder="Name, e.g. Laptop" maxlength="100" autocomplete="off" enterkeyhint="done" aria-label="Token name" />
        <button class="btn primary small" type="submit" disabled={!name.trim() || creating}>{creating ? 'Creating…' : 'Create'}</button>
      </form>
    {:else}
      <button class="row add" onclick={startNaming}><Icon name="plus" size={20} stroke={2} /> New token</button>
    {/if}
  {/if}
{/if}

<style>
  .loading {
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 9px;
    min-height: 62px;
  }
  .name {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  form input {
    flex: 1;
    min-width: 0;
    padding: 7px 12px;
  }
  .add {
    gap: 8px;
    font-weight: 500;
    color: var(--accent);
  }
</style>
