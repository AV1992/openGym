import { describe, it, expect } from 'vitest'
import { routineExport, ROUTINE_EXPORT_FORMAT, ROUTINE_EXPORT_VERSION } from './routine-export.js'

const catalogue = {
  '0652': { n: 'Pull-up', bp: 'back', eq: 'body weight', tg: 'lats', sm: ['biceps'] },
  '0662': { n: 'Push-up', bp: 'chest', eq: 'body weight', tg: 'pectorals', sm: ['triceps', 'shoulders'] },
}
const lookup = id => catalogue[id] || null
const now = new Date('2027-01-02T10:00:00Z')

describe('routineExport', () => {
  it('writes the format header, the routine facts and each exercise with its sets and reps', () => {
    const routine = { name: 'EMOM', note: 'Focus on form', folder: 'Block 1', prog: 'linear', ex: [
      { id: '0652', sets: 10, reps: 3, mode: 'reps', bodyweight: true },
    ] }
    const out = routineExport(routine, { unit: 'kg' }, { exercise: lookup, now })
    expect(out.format).toBe(ROUTINE_EXPORT_FORMAT)
    expect(out.version).toBe(ROUTINE_EXPORT_VERSION)
    expect(out.exportedAt).toBe('2027-01-02T10:00:00.000Z')
    expect(out.routine).toEqual({ name: 'EMOM', note: 'Focus on form', folder: 'Block 1', progression: 'linear', exerciseCount: 1 })
    expect(out.exercises).toEqual([{
      position: 1,
      exercise: { id: '0652', name: 'Pull-up', bodyPart: 'back', equipment: 'body weight', targetMuscle: 'lats', secondaryMuscles: ['biceps'] },
      mode: 'reps', sets: 10, reps: 3, bodyweight: true,
    }])
  })
  it('keeps weights in the profile unit and leaves out the empty ones', () => {
    const routine = { name: 'Legs', ex: [{ id: '0652', sets: 3, reps: 5, weight: 60 }, { id: '0662', sets: 3, reps: 8, weight: 0 }] }
    const out = routineExport(routine, { unit: 'lb' }, { exercise: lookup, now })
    expect(out.weightUnit).toBe('lb')
    expect(out.exercises[0]).toMatchObject({ weight: 60, weightUnit: 'lb' })
    expect(out.exercises[1]).not.toHaveProperty('weight')
    expect(out.exercises[1]).not.toHaveProperty('weightUnit')
  })
  it('names a superset as letters and writes its EMOM once, on the first member', () => {
    const routine = { name: 'EMOM', ex: [
      { id: '0652', sets: 10, reps: 3, sg: 'sgX', sgCircuit: { mode: 'emom', every: 60, count: 20 } },
      { id: '0662', sets: 10, reps: 3, sg: 'sgX', sgCircuit: { mode: 'emom', every: 60, count: 20 } },
    ] }
    const out = routineExport(routine, { unit: 'kg' }, { exercise: lookup, now })
    expect(out.exercises[0]).toMatchObject({ group: 'A', circuit: { mode: 'emom', everySeconds: 60, intervals: 20 } })
    expect(out.exercises[1].group).toBe('A')
    expect(out.exercises[1]).not.toHaveProperty('circuit')
  })
  it('uses the own name of a custom exercise that is not in the catalogue', () => {
    const S = { unit: 'kg', customEx: [{ id: 'c1', n: 'Band pull-apart' }] }
    const out = routineExport({ name: 'Own', ex: [{ id: 'c1', sets: 3, reps: 15 }] }, S, { exercise: () => null, now })
    expect(out.exercises[0].exercise).toEqual({ id: 'c1', name: 'Band pull-apart' })
  })
  it('falls back to the id when nothing is known, and copes with an empty routine', () => {
    const out = routineExport({ name: 'Empty', ex: [] }, { unit: 'kg' }, { exercise: () => null, now })
    expect(out.exercises).toEqual([])
    expect(out.routine.exerciseCount).toBe(0)
    const unknown = routineExport({ name: 'X', ex: [{ id: 'zzz', sets: 1, reps: 1 }] }, {}, { now })
    expect(unknown.exercises[0].exercise.name).toBe('zzz')
    expect(unknown.weightUnit).toBe('kg')
  })
})
