// Hierarchical tags: a tag with "/" is a path, "Grammar/Articles & nouns".
// A filter or search tag matches the tag itself and everything under it, at
// the "/" boundary ("Grammar" matches "Grammar/Tenses", not "Grammarly").

export const TAG_SEP = '/'

export const tagKey = (tag: string): string => tag.toLowerCase()

export function tagMatches(filterTag: string, cardTag: string): boolean {
  const f = tagKey(filterTag)
  const c = tagKey(cardTag)
  return c === f || c.startsWith(f + TAG_SEP)
}

export function isTagDescendant(ancestor: string, tag: string): boolean {
  return tagKey(tag).startsWith(tagKey(ancestor) + TAG_SEP)
}

// When two spellings of a segment meet ("the guardian" vs "The Guardian"),
// keep the one with capital letters; otherwise keep the first.
export function preferTagSegment(a: string, b: string): string {
  const aUpper = a !== a.toLowerCase()
  const bUpper = b !== b.toLowerCase()
  return !aUpper && bUpper ? b : a
}

export function preferTagLabel(a: string, b: string): string {
  const as = a.split(TAG_SEP)
  const bs = b.split(TAG_SEP)
  if (as.length !== bs.length) return a
  return as.map((s, i) => preferTagSegment(s, bs[i]!)).join(TAG_SEP)
}

// Maps each lowercased tag path (and ancestor path) to one canonical display
// path, sharing chosen segment casing down its subtree ("the guardian" +
// "The Guardian" + "the guardian/opinion" → "The Guardian", "The Guardian/opinion").
export function canonicalTagPaths(tags: Iterable<string>): Map<string, string> {
  const segByPrefix = new Map<string, string>()
  const rawPaths = new Set<string>()
  for (const raw of tags) {
    if (!raw) continue
    rawPaths.add(raw)
    const parts = raw.split(TAG_SEP)
    let prefix = ''
    for (const seg of parts) {
      prefix = prefix ? `${prefix}${TAG_SEP}${tagKey(seg)}` : tagKey(seg)
      const prev = segByPrefix.get(prefix)
      segByPrefix.set(prefix, prev === undefined ? seg : preferTagSegment(prev, seg))
    }
  }
  const out = new Map<string, string>()
  for (const raw of rawPaths) {
    const parts = raw.split(TAG_SEP)
    let prefix = ''
    const built: string[] = []
    for (const seg of parts) {
      prefix = prefix ? `${prefix}${TAG_SEP}${tagKey(seg)}` : tagKey(seg)
      built.push(segByPrefix.get(prefix) ?? seg)
    }
    out.set(tagKey(raw), built.join(TAG_SEP))
  }
  return out
}

// Folds flat {tag, n} counts case-insensitively under canonical paths.
export function foldTagCounts(entries: readonly { tag: string; n: number }[]): { tag: string; n: number }[] {
  const canon = canonicalTagPaths(entries.map((e) => e.tag))
  const counts = new Map<string, { tag: string; n: number }>()
  for (const e of entries) {
    const k = tagKey(e.tag)
    const label = canon.get(k) ?? e.tag
    const prev = counts.get(k)
    counts.set(k, { tag: label, n: (prev?.n ?? 0) + e.n })
  }
  return [...counts.values()].sort((a, b) => b.n - a.n || a.tag.localeCompare(b.tag))
}

// 'a/b/c' → ['a', 'a/b']: the paths above a tag, top first.
export function tagAncestors(tag: string): string[] {
  const parts = tag.split(TAG_SEP)
  return parts.slice(1).map((_, i) => parts.slice(0, i + 1).join(TAG_SEP))
}

// 'a/b' → 'b'.
export function tagLeaf(tag: string): string {
  return tag.slice(tag.lastIndexOf(TAG_SEP) + 1)
}

// 'a/b/c' → 'a/b'; null for a top-level tag.
export function tagParent(tag: string): string | null {
  const i = tag.lastIndexOf(TAG_SEP)
  return i < 0 ? null : tag.slice(0, i)
}

// Each path segment trimmed with its spaces collapsed, empty segments
// dropped: " a // b  c/ " → "a/b c". '' when nothing is left. Case kept.
export function cleanTag(tag: string | null | undefined, max = Infinity): string {
  const segs = (s: string) => s.split(TAG_SEP).map((p) => p.replace(/\s+/g, ' ').trim()).filter(Boolean).join(TAG_SEP)
  const t = segs(tag ?? '')
  // Cut at the limit, then clean again so the cut can't leave a dangling "/".
  return t.length > max ? segs(t.slice(0, max)) : t
}

// Cleans each tag and folds case-only duplicates ("the guardian", "The Guardian"
// → ["The Guardian"]), keeping the order of first appearance.
export function dedupeTags(raw: readonly string[] | undefined, max = Infinity): string[] {
  const out: string[] = []
  const idx = new Map<string, number>()
  for (const t of raw ?? []) {
    const s = cleanTag(t, max)
    if (!s) continue
    const k = tagKey(s)
    const at = idx.get(k)
    if (at === undefined) {
      idx.set(k, out.length)
      out.push(s)
    } else {
      out[at] = preferTagLabel(out[at]!, s)
    }
  }
  return out
}

// `from` and everything under it moved to `to` ("from/x" → "to/x"); null when
// the tag isn't under `from`.
export function renamedTag(tag: string, from: string, to: string): string | null {
  if (tagKey(tag) === tagKey(from)) return to
  if (!isTagDescendant(from, tag)) return null
  return tag[from.length] === TAG_SEP
    ? to + tag.slice(from.length)
    : `${to}${TAG_SEP}${tag.split(TAG_SEP).slice(from.split(TAG_SEP).length).join(TAG_SEP)}`
}
