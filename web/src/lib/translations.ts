// One translation rewritten in place. Emptied, or the same as another one of
// the list, it goes; its place in the order stays.
export function rewrite(list: readonly string[], i: number, text: string): string[] {
  const t = text.replace(/\s+/g, ' ').trim()
  const same = (v: string) => v.toLowerCase() === t.toLowerCase()
  if (!t || list.some((v, k) => k !== i && same(v))) return list.filter((_, k) => k !== i)
  return list.map((v, k) => (k === i ? t : v))
}
