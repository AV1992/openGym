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

/**
 * Every exercise's reps over these workouts, most first, without those that did none. The rank
 * on the Stats page (top five, the rest behind "Show more").
 */
export function repTotalsByExercise(workouts) {
  const totals = new Map()
  for (const w of workouts || []) {
    for (const en of w?.entries || []) {
      for (const s of en.sets || []) {
        if (isWarmupRow(s)) continue
        const r = completedRepsOf(s)
        if (r > 0) totals.set(en.id, (totals.get(en.id) || 0) + r)
      }
    }
  }
  return [...totals.entries()].map(([id, reps]) => ({ id, reps })).sort((a, b) => b.reps - a.reps || String(a.id).localeCompare(String(b.id)))
}
