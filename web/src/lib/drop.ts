import type { WordStatus } from '@recall/core'
import { editOutbox, flushNow } from './app.svelte.ts'
import type { CachedList } from './cachedList.svelte.ts'
import type { EditKind } from './editOutbox.ts'
import { facts } from './facts.svelte.ts'
import { session } from './review.svelte.ts'
import { haptic } from './telegram.ts'
import { showToast } from './toast.svelte.ts'
import { words } from './words.svelte.ts'

// Drop: the card is never shown again but kept (status rejected), so the
// same word or question isn't added again. It is gone at once, offline too:
// the server hears of it with the other edits. Undo brings it back to where
// it was, on screen if it was there.
export function dropCard(kind: EditKind, id: string, text: string): void {
  const putBack = session.takeOut(id)
  setStatus(kind, id, 'rejected')
  session.markStale()
  haptic.impact('medium')
  void flushNow()
  showToast(`Dropped “${short(text)}”`, {
    action: {
      label: 'Undo',
      run: () => {
        putBack()
        restoreCard(kind, id, text)
      },
    },
  })
}

// Back in the reviews: the undo of a drop, or Restore on a dropped card.
export function restoreCard(kind: EditKind, id: string, text: string): void {
  setStatus(kind, id, 'active')
  showToast(`Restored “${short(text)}”`)
  // Sends the change first; then the queue may have the card for today.
  void session.refresh()
}

function setStatus(kind: EditKind, id: string, status: WordStatus) {
  editOutbox.add(kind, id, { status })
  if (kind === 'word') patchList(words, id, status)
  else patchList(facts, id, status)
}

// The Cards tab's copy follows; it may not have been read from the device yet.
function patchList<T extends { id: string; status: WordStatus }>(list: CachedList<T>, id: string, status: WordStatus) {
  void list.restore().then(() => {
    const x = list.get(id)
    if (x) list.upsert({ ...x, status })
  })
}

function short(text: string): string {
  const plain = text.replace(/[`*_#>]/g, '').replace(/\s+/g, ' ').trim()
  return plain.length > 40 ? `${plain.slice(0, 39)}…` : plain
}
