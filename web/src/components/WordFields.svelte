<script lang="ts">
  import TagSuggest from './TagSuggest.svelte'
  import { CEFR_LEVELS, PARTS_OF_SPEECH } from '@recall/core'
  import { autogrow } from '../lib/autogrow.ts'
  import { POS_NAMES, type WordForm } from '../lib/wordForm.ts'
  import Icon from './Icon.svelte'
  import SpeakButton from './SpeakButton.svelte'
  import TranslationChips from './TranslationChips.svelte'

  // Every field of a word except (optionally) the term. Used by the add
  // screen's draft card and the editor; `form` is edited in place.
  let {
    form = $bindable(),
    showTerm = true,
    langs = ['en', 'ru'],
    onsubmit,
    onedit,
    translationInput = $bindable(),
    tags = [],
    say = '',
  }: {
    form: WordForm
    // The deck's tags, to complete the tags field from.
    tags?: string[]
    showTerm?: boolean
    // What Listen says while the form has no term of its own (the add
    // screen keeps it in the field above).
    say?: string
    langs?: [string, string]
    onsubmit?: () => void
    // Any change by the user (not by code).
    onedit?: () => void
    translationInput?: HTMLInputElement
  } = $props()

  const [target, native] = $derived(langs)

  function addExample() {
    form.examples = [...form.examples, { text: '', translation: '' }]
    onedit?.()
  }

  function removeExample(i: number) {
    form.examples = form.examples.filter((_, k) => k !== i)
    onedit?.()
  }
</script>

<div class="fields" oninput={() => onedit?.()} onchange={() => onedit?.()} role="group">
  {#if showTerm}
    <label class="field">
      <span class="field-label">Word or phrase</span>
      <input bind:value={form.term} maxlength="200" lang={target} autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" />
    </label>
  {/if}

  <div class="field">
    <span class="field-label">Translations <em>main first · tap one to fix or move</em></span>
    <div class="box"><TranslationChips bind:value={form.translations} bind:input={translationInput} lang={native} {onsubmit} /></div>
  </div>

  <div class="pair">
    <label class="field">
      <span class="field-label">Part of speech</span>
      <select bind:value={form.pos}>
        {#each PARTS_OF_SPEECH as p (p)}<option value={p}>{POS_NAMES[p]}</option>{/each}
      </select>
    </label>
    <label class="field">
      <span class="field-label">Level</span>
      <select bind:value={form.cefr}>
        <option value="">—</option>
        {#each CEFR_LEVELS as c (c)}<option value={c}>{c}</option>{/each}
      </select>
    </label>
  </div>

  <div class="field">
    <span class="field-label">Pronunciation <em>IPA, General American</em></span>
    <span class="ipa">
      <input aria-label="Pronunciation" bind:value={form.ipa} maxlength="200" placeholder="Optional" lang={target} autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" />
      {#if form.term || say}<span class="say"><SpeakButton term={form.term || say} lang={target} ipa={form.ipa.trim() || null} /></span>{/if}
    </span>
  </div>

  <div class="field">
    <span class="field-label">Examples</span>
    {#each form.examples as ex, i (i)}
      <div class="example">
        <textarea bind:value={ex.text} maxlength="500" use:autogrow={ex.text} rows="1" lang={target} placeholder="Sentence with the word"></textarea>
        <textarea class="tr" bind:value={ex.translation} maxlength="500" use:autogrow={ex.translation} rows="1" lang={native} placeholder="Translation (optional)"></textarea>
        <button type="button" class="rm" onclick={() => removeExample(i)} aria-label="Remove example {i + 1}"><Icon name="x" size={16} stroke={2} /></button>
      </div>
    {/each}
    {#if form.examples.length < 5}
      <button type="button" class="btn small" onclick={addExample}><Icon name="plus" size={16} stroke={2.2} /> Example</button>
    {/if}
  </div>

  <label class="field">
    <span class="field-label">Note <em>usage, register, collocations</em></span>
    <textarea bind:value={form.note} maxlength="2000" use:autogrow={form.note} rows="1" lang={native} placeholder="Optional"></textarea>
  </label>

  <label class="field">
    <span class="field-label">Tags <em>book, article, topic</em></span>
    <input bind:value={form.tags} placeholder="comma-separated; a/b nests" autocomplete="off" autocapitalize="off" />
  </label>
  <TagSuggest bind:value={form.tags} {tags} />
</div>

<style>
  /* Several controls in one field: the box is the field, and takes its focus
     ring. */
  .box,
  .example {
    border-radius: var(--radius-m);
    background: var(--surface);
    border: 1px solid var(--border);
    transition:
      border-color var(--t-fast) ease,
      box-shadow var(--t-fast) ease;
  }
  .box:has(:global(input:focus)),
  .example:has(textarea:focus) {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-ring);
  }
  .box {
    padding: 6px;
  }
  .pair {
    display: grid;
    grid-template-columns: 1.6fr 1fr;
    gap: 10px;
  }
  .ipa {
    position: relative;
    display: flex;
  }
  .ipa input {
    padding-right: 48px;
  }
  .say {
    position: absolute;
    inset: 0 12px 0 auto;
    display: flex;
  }
  .example {
    position: relative;
    display: flex;
    flex-direction: column;
  }
  .example textarea {
    border: 0;
    background: transparent;
    padding-right: 44px;
    min-height: 44px;
  }
  .example textarea:focus {
    box-shadow: none;
  }
  .example .tr {
    border-top: 1px solid var(--border);
    border-radius: 0 0 var(--radius-m) var(--radius-m);
    font-size: 16px;
    color: var(--muted);
  }
  .rm {
    position: absolute;
    top: 0;
    right: 0;
    width: 44px;
    height: 44px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--faint);
  }
  .btn {
    align-self: flex-start;
  }
</style>
