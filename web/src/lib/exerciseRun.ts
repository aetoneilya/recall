// Which of a rule's exercises one review of it goes through.
import { isWriteType, type ExerciseItem } from '@recall/core'

// A written sentence needs the grader: without it (offline, or a server with
// no key) it is left out, and so is one put aside (`skipped`: passed over, or
// it couldn't be checked). One answered already stays: results are kept by
// place in this list.
export function reviewItems<T extends Pick<ExerciseItem, 'id' | 'type'>>(all: readonly T[], o: { canGrade: boolean; skipped?: readonly string[]; answered?: readonly { id: string }[] }): T[] {
  return all.filter((e) => !isWriteType(e.type) || !!o.answered?.some((r) => r.id === e.id) || (o.canGrade && !o.skipped?.includes(e.id)))
}
