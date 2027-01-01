import { describe, it, expect } from 'vitest'
import { routineExport, exportFileName, ROUTINE_EXPORT_FORMAT, ROUTINE_EXPORT_VERSION } from './routine-export.ts'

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
      exercise: { id: '0652', name: 'Pull-up', bodyPart: 'back', equipment: 'body weight', targetMuscle: 'lats' },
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
  it('keeps the settings a slot carries: rests, progression, cardio, programmes and substitutes', () => {
    const routine = { name: 'All', ex: [
      { id: '0652', sets: 4, reps: 6, repsMin: 5, restSec: 150, warmupSets: 2, prog: 'double', inc: 2.5, side: true, note: 'Pause' },
      { id: 'run', mode: 'cardio', min: 20, speed: 9, incline: 1, sets: 1 },
      { id: '0662', sets: 5, reps: 5, tm: 100, tmU: 'kg', tmInc: 2.5, accPct: 70, backoff: true, backoffPct: 80, backoffReps: 8, subs: ['0652'], subCfg: { '0652': { sets: 3 } }, bands: ['light'], preType: { sets: 3 }, _ts: 123 },
    ] }
    const S = { unit: 'kg', speedUnit: 'mph' }
    const out = routineExport(routine, S, { exercise: lookup, now })
    expect(out.exercises[0]).toMatchObject({ restSeconds: 150, warmupSets: 2, progression: 'double', progressionStep: 2.5, progressionStepUnit: 'kg', perSide: true, note: 'Pause' })
    // 9 km/h is stored; in a profile on mph it is written as mph, not as the stored 9.
    expect(out.exercises[1]).toMatchObject({ mode: 'cardio', cardio: { minutes: 20, speed: 5.59, speedUnit: 'mph', incline: 1 } })
    const kmh = routineExport({ name: 'K', ex: [{ id: 'run', mode: 'cardio', min: 10, speed: 9, sets: 1 }] }, { unit: 'kg', speedUnit: 'kmh' }, { exercise: lookup, now })
    expect(kmh.exercises[0].cardio).toMatchObject({ speed: 9, speedUnit: 'kmh' })
    expect(out.exercises[2]).toMatchObject({
      trainingMax: { value: 100, unit: 'kg', increment: 2.5 },
      accumulation: { percent: 70 },
      backOff: { percent: 80, reps: 8 },
      bands: ['light'],
      substitutes: [{ id: '0652', name: 'Pull-up' }],
      substituteSettings: { '0652': { sets: 3 } },
    })
  })
  it('drops bookkeeping and the pre-set, and keeps any other slot key as it is', () => {
    const routine = { name: 'Raw', ex: [{ id: '0652', sets: 3, reps: 5, _ts: 1, preType: { sets: 3 }, someFutureKey: { a: 1 } }] }
    const out = routineExport(routine, { unit: 'kg' }, { exercise: lookup, now })
    expect(out.exercises[0].other).toEqual({ someFutureKey: { a: 1 } })
    expect(JSON.stringify(out)).not.toContain('preType')
    expect(JSON.stringify(out)).not.toContain('_ts')
  })
  it('gives the group name, rest and circuit to its first member only', () => {
    const routine = { name: 'G', ex: [
      { id: '0652', sets: 3, reps: 8, sg: 'g', sgName: 'Pull', sgRest: 90, sgCircuit: { mode: 'circuit', rounds: 3 } },
      { id: '0662', sets: 3, reps: 8, sg: 'g', sgName: 'Pull', sgRest: 90, sgCircuit: { mode: 'circuit', rounds: 3 } },
    ] }
    const out = routineExport(routine, { unit: 'kg' }, { exercise: lookup, now })
    expect(out.exercises[0]).toMatchObject({ groupName: 'Pull', groupRestSeconds: 90, circuit: { mode: 'circuit', rounds: 3 } })
    expect(out.exercises[1].groupName).toBeUndefined()
    expect(out.exercises[1].circuit).toBeUndefined()
  })
  it('keeps the settings of every circuit mode, not only the rounds', () => {
    const routine = { name: 'C', ex: [
      { id: '0652', sets: 1, reps: 10, sg: 'a', sgCircuit: { mode: 'amrap', cap: 600 } },
      { id: '0662', sets: 1, reps: 10, sg: 'b', sgCircuit: { mode: 'intervals', work: 20, rest: 10, rounds: 8 } },
      { id: '0652', sets: 1, reps: 10, sg: 'c', sgCircuit: { mode: 'circuit', rounds: 3, gap: 30 } },
    ] }
    const out = routineExport(routine, { unit: 'kg' }, { exercise: lookup, now })
    expect(out.exercises[0].circuit).toEqual({ mode: 'amrap', capSeconds: 600 })
    expect(out.exercises[1].circuit).toEqual({ mode: 'intervals', workSeconds: 20, restSeconds: 10, rounds: 8 })
    expect(out.exercises[2].circuit).toEqual({ mode: 'circuit', rounds: 3, gapSeconds: 30 })
  })
})

describe('exportFileName', () => {
  it('folds accents and keeps letters and digits', () => {
    expect(exportFileName('Rückenübung', '2027-01-02')).toBe('opengym-ruckenubung-2027-01-02.json')
    expect(exportFileName('Beine Übung 2', '2027-01-02')).toBe('opengym-beine-ubung-2-2027-01-02.json')
  })
  it('falls back to a generic name when nothing is left', () => {
    expect(exportFileName('  ', '2027-01-02')).toBe('opengym-routine-2027-01-02.json')
    expect(exportFileName(undefined, '2027-01-02')).toBe('opengym-routine-2027-01-02.json')
  })
})
