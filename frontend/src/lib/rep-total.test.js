import { describe, it, expect } from 'vitest'
import { totalRepsOf } from './rep-total.js'

const w = (d, entries) => ({ d, start: '18:00', entries })
const pullUp = sets => ({ id: 'pu', sets })

describe('totalRepsOf', () => {
  it('adds the reps of every done working set across workouts', () => {
    const workouts = [
      w('2026-12-27', [pullUp([{ r: 10, w: 0, done: true }, { r: 10, w: 0, done: true }, { r: 10, w: 0, done: true }])]),
      w('2026-12-29', [pullUp([{ r: 10, w: 0, done: true }, { r: 9, w: 0, done: true }])]),
    ]
    expect(totalRepsOf(workouts, 'pu')).toBe(49)
  })
  it('leaves out sets that were not done and warm-up sets', () => {
    const workouts = [w('2026-12-27', [pullUp([
      { r: 10, w: 0, done: true },
      { r: 10, w: 0, done: false },
      { r: 6, w: 0, done: true, warmup: true },
    ])])]
    expect(totalRepsOf(workouts, 'pu')).toBe(10)
  })
  it('counts only the chosen exercise', () => {
    const workouts = [w('2026-12-27', [pullUp([{ r: 10, done: true }]), { id: 'pushup', sets: [{ r: 10, done: true }] }])]
    expect(totalRepsOf(workouts, 'pushup')).toBe(10)
  })
  it('is zero for no workouts or an exercise never done', () => {
    expect(totalRepsOf([], 'pu')).toBe(0)
    expect(totalRepsOf(undefined, 'pu')).toBe(0)
    expect(totalRepsOf([w('2026-12-27', [])], 'pu')).toBe(0)
  })
})
