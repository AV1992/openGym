// The reps one exercise has done across some workouts: every finished working set's reps, warm-up
// sets and sets not done left out. Reads a logged session back, so it is tested beside it
// (rep-total.test.js). Side sets count each side that was done (completedRepsOf).
import { completedRepsOf } from './history/metrics.ts'
import { isWarmupRow } from './workout-model.ts'

export function totalRepsOf(workouts, exId) {
  let total = 0
  for (const w of workouts || []) {
    for (const en of w?.entries || []) {
      if (en.id !== exId) continue
      for (const s of en.sets || []) if (!isWarmupRow(s)) total += completedRepsOf(s)
    }
  }
  return total
}
