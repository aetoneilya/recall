// A typed answer next to the right one, as a word's card shows them.
import { answerDiff, type AnswerCheck, type DiffPart } from '@recall/core'

export interface Verdict {
  // The answer the card shows big, the letters the typed one missed marked.
  answer: DiffPart[]
  // What was typed, its wrong letters marked; null when it was right or blank.
  typed: DiffPart[] | null
  // The accepted answer it was compared with, when that isn't the big one.
  other: DiffPart[] | null
}

const plain = (text: string): DiffPart[] => [{ text, same: true }]

// Spaces at the edges of a marked stretch stay outside of the mark.
function trimMarks(parts: DiffPart[]): DiffPart[] {
  return parts.flatMap((p) => {
    if (p.same) return [p]
    const [, before, core, after] = /^(\s*)(.*?)(\s*)$/s.exec(p.text)!
    if (!core) return [p]
    return [...(before ? plain(before) : []), { text: core, same: false }, ...(after ? plain(after) : [])]
  })
}

export function verdict(typed: string, check: AnswerCheck | null, answer: string): Verdict {
  const matched = check?.matched ?? null
  if (!check || check.verdict === 'empty') return { answer: plain(answer), typed: null, other: null }
  if (check.verdict === 'exact') return { answer: plain(answer), typed: null, other: !matched || matched === answer ? null : plain(matched) }
  // Something else entirely: letter by letter says nothing.
  const near = check.verdict === 'close' || (!!matched && check.distance <= Math.ceil(matched.length / 2))
  if (!near || !matched) return { answer: plain(answer), typed: plain(typed.trim()), other: null }
  const diff = answerDiff(typed, matched)
  const input = trimMarks(diff.input)
  const expected = trimMarks(diff.expected)
  if (matched !== answer) return { answer: plain(answer), typed: input, other: expected }
  // The diff leaves out a "to " or an article that wasn't typed: put back.
  const lead = answer.trim().slice(0, answer.trim().length - diff.expected.map((p) => p.text).join('').length)
  return { answer: lead ? [...plain(lead), ...expected] : expected, typed: input, other: null }
}
