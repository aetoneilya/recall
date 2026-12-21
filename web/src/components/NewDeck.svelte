<script lang="ts">
  import { untrack } from 'svelte'
  import { api } from '../lib/app.svelte.ts'
  import { errorText, showToast } from '../lib/toast.svelte.ts'
  import type { DeckWithCounts } from '../lib/types.ts'
  import Disclosure from './Disclosure.svelte'

  // A new deck: a name, and languages only for one that takes words.
  // `unfolded`: how it starts, for when there is no deck yet.
  let { unfolded = false, onadded }: { unfolded?: boolean; onadded: (d: DeckWithCounts) => void } = $props()

  let open = $state(untrack(() => unfolded))
  let name = $state('')
  let withLangs = $state(false)
  let targetLang = $state('')
  let nativeLang = $state('ru')
  let adding = $state(false)
  const code = (s: string) => s.trim().toLowerCase()
  const langOk = (s: string) => /^[a-z]{2,3}$/.test(code(s))
  const ready = $derived(!!name.trim() && !adding && (!withLangs || (langOk(targetLang) && langOk(nativeLang))))

  async function add(e: SubmitEvent) {
    e.preventDefault()
    if (!ready) return
    adding = true
    try {
      const d = await api.createDeck({ name: name.trim(), ...(withLangs ? { targetLang: code(targetLang), nativeLang: code(nativeLang) } : {}) })
      showToast(`Added “${d.name}”`)
      name = ''
      withLangs = false
      targetLang = ''
      open = false
      onadded(d)
    } catch (err) {
      showToast(`Not added: ${errorText(err)}`)
    } finally {
      adding = false
    }
  }
</script>

<Disclosure label="New deck" sub="Another language, or any subject" bind:open>
  <form class="row col" onsubmit={add}>
    <input bind:value={name} placeholder="Name, e.g. Programming" autocomplete="off" enterkeyhint="done" aria-label="New deck name" />
    <label class="line">
      <span class="grow">Takes words <span class="sub">A language to learn: words with translations, both directions</span></span>
      <input type="checkbox" class="switch" bind:checked={withLangs} />
    </label>
    {#if withLangs}
      <div class="line">
        <label class="lang">Learning<input bind:value={targetLang} placeholder="de" maxlength="3" autocomplete="off" autocapitalize="off" spellcheck="false" /></label>
        <label class="lang">Yours<input bind:value={nativeLang} placeholder="ru" maxlength="3" autocomplete="off" autocapitalize="off" spellcheck="false" /></label>
      </div>
    {/if}
    <button class="btn primary" type="submit" disabled={!ready}>{adding ? 'Adding…' : 'Add deck'}</button>
  </form>
</Disclosure>

<style>
  form {
    padding-bottom: 16px;
  }
  .line {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .lang {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 13px;
    color: var(--muted);
  }
</style>
