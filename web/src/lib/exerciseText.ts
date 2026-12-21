// Exercises in words, for the pool in a card's editor.
import { NOTHING } from '@recall/core'
import type { ExerciseInfo } from './types.ts'

type Answer = Pick<ExerciseInfo, 'type' | 'answer' | 'accepted' | 'options' | 'wrong' | 'rubric'>

// The answer in one line. `was`: the mistake to spot; `right`: the answer;
// `rest`, quieter: the other options, or how it is graded.
export function answerLine(e: Answer): { was: string; right: string; rest: string } {
  if (e.type === 'write') return { was: '', right: '', rest: ['Graded by ChatGPT', e.rubric].filter(Boolean).join(' · ') }
  if (e.type === 'choose' || e.type === 'spot') {
    return { was: (e.type === 'spot' && e.wrong) || '', right: e.answer, rest: (e.options ?? []).filter((o) => o !== e.answer).join(' · ') }
  }
  // Typed ones, from before tapping: kept, not made any more.
  return { was: '', right: e.answer, rest: [...e.accepted, 'typed (legacy)'].join(' · ') }
}

// How it has gone; empty for one not answered yet.
export function historyLine(e: Pick<ExerciseInfo, 'status' | 'needsReview' | 'correctCount' | 'wrongCount'>): string {
  const tries = e.correctCount + e.wrongCount
  return [
    ...(e.status === 'flagged' ? ['Left out of reviews'] : []),
    ...(e.needsReview ? ['You said “I was right”'] : []),
    ...(tries ? [`${e.correctCount} of ${tries} correct`] : []),
  ].join(' · ')
}

// "at; in; -" → at, in, — (nothing), as they'll be saved.
export function splitOptions(text: string): string[] {
  const out = text.split(';').map((o) => o.replace(/\s+/g, ' ').trim()).filter(Boolean).map((o) => (o === '-' || o === '–' ? NOTHING : o))
  return [...new Set(out)]
}

// What the form says instead of cleanExercise's own words.
const PROBLEMS: Record<string, string> = {
  'a choose text needs exactly one ___': 'Put one ___ in the sentence, where the word goes.',
  'choose needs 2–4 options': 'Give two to four options.',
  'a spot text has no ___': 'No ___ here: the sentence has the mistake in it.',
  'the wrong token(s) must occur exactly once in the text, as whole words': 'The mistake has to be in the sentence once, written the same.',
  'spot needs 1–4 replacement options': 'Give one to four replacements.',
  "an option repeats the wrong token(s)": 'One of the replacements is the mistake itself.',
}
export const exerciseProblem = (error: string): string => PROBLEMS[error] ?? error
