// A routine as a plain JSON document, for reading elsewhere (an AI, a spreadsheet, a backup by
// hand). It carries the exercises with their sets, reps, weights and superset or EMOM groups, and
// a few facts about the routine. No pictures, no videos: the exercise media are licensed
// separately (NOTICE.md), so only the text of the catalogue goes in.
//
// `exercise(id)` gives the catalogue record (or the user's own exercise) for a slot's id, so the
// module stays free of the library and is tested on its own (routine-export.test.js).
import { cleanCircuit } from './circuit.js'

export const ROUTINE_EXPORT_FORMAT = 'opengym-routine'
export const ROUTINE_EXPORT_VERSION = 1

const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''))

// The group letters A, B, C … in the order the groups first appear in the routine.
function groupLetters(ex) {
  const letters = new Map()
  for (const s of ex) {
    if (s?.sg && !letters.has(s.sg)) letters.set(s.sg, String.fromCharCode(65 + letters.size))
  }
  return letters
}

export function routineExport(routine, S, { exercise = () => null, now = new Date() } = {}) {
  const unit = S?.unit === 'lb' ? 'lb' : 'kg'
  const slots = Array.isArray(routine?.ex) ? routine.ex.filter(Boolean) : []
  const letters = groupLetters(slots)
  const customName = id => {
    const c = (S?.customEx || []).find(x => x?.id === id)
    return c ? (c.n || c.name || null) : null
  }

  const exercises = slots.map((s, i) => {
    const info = exercise(s.id) || {}
    const circuit = s.sg ? cleanCircuit(s.sgCircuit) : null
    const weight = Number(s.weight)
    return clean({
      position: i + 1,
      exercise: clean({
        id: s.id,
        name: info.n || customName(s.id) || s.id,
        bodyPart: info.bp,
        equipment: info.eq,
        targetMuscle: info.tg,
        secondaryMuscles: Array.isArray(info.sm) ? info.sm : (info.sm ? [info.sm] : undefined),
      }),
      mode: s.mode || 'reps',
      sets: s.sets,
      setsMax: s.setsMax,
      reps: s.reps,
      repsMin: s.repsMin,
      seconds: s.sec,
      metres: s.m,
      weight: weight > 0 ? weight : undefined,
      weightUnit: weight > 0 ? unit : undefined,
      bodyweight: s.bodyweight ? true : undefined,
      group: s.sg ? letters.get(s.sg) : undefined,
      circuit: circuit && (!i || slots[i - 1]?.sg !== s.sg) ? clean({
        mode: circuit.mode,
        everySeconds: circuit.every,
        intervals: circuit.count,
        rounds: circuit.rounds,
      }) : undefined,
      note: s.note || undefined,
    })
  })

  return clean({
    format: ROUTINE_EXPORT_FORMAT,
    version: ROUTINE_EXPORT_VERSION,
    exportedAt: now.toISOString(),
    routine: clean({
      name: routine?.name || '',
      note: routine?.note,
      folder: routine?.folder,
      progression: routine?.prog,
      exerciseCount: exercises.length,
    }),
    weightUnit: unit,
    exercises,
  })
}
