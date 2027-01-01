// A routine as a plain JSON document, for reading elsewhere (an AI, a spreadsheet, a backup by
// hand). It carries the exercises with their sets, reps, weights and superset or EMOM groups, and
// a few facts about the routine. No pictures, no videos: the exercise media are licensed
// separately (NOTICE.md), so only the text of the catalogue goes in.
//
// `exercise(id)` gives the catalogue record (or the user's own exercise) for a slot's id, so the
// module stays free of the library and is tested on its own (routine-export.test.js).
import { cleanCircuit } from './circuit.js'
import { toSpeed } from './speed.js'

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

// Slot keys the export names itself, and keys it leaves out: the sets that group exercises
// (sg, sgCircuit and the group's name and rests are written by the group itself), and bookkeeping.
const NAMED = new Set(['id', 'sets', 'reps', 'repsMin', 'setsMax', 'sec', 'm', 'weight', 'mode', 'bodyweight', 'side',
  'note', 'sg', 'sgCircuit', 'sgName', 'sgRest', 'sgGap', 'prog', 'inc', 'restSec', 'repHold', 'warmup', 'warmupRows',
  'warmupSets', 'bands', 'min', 'speed', 'incline', 'tm', 'tmU', 'tmInc', 'accPct', 'intSets', 'intReps', 'intPct',
  'intWins', 'backoff', 'backoffPct', 'backoffReps', 'lastToFailure', 'failureSets', 'intensifier', 'pyramid', 'subs',
  'subCfg'])
const INTERNAL = new Set(['_ts', '_f', 'preType'])

export function routineExport(routine, S, { exercise = () => null, now = new Date() } = {}) {
  const unit = S?.unit === 'lb' ? 'lb' : 'kg'
  const speedUnit = S?.speedUnit === 'mph' ? 'mph' : 'kmh'
  const slots = Array.isArray(routine?.ex) ? routine.ex.filter(Boolean) : []
  const letters = groupLetters(slots)
  const customName = id => {
    const c = (S?.customEx || []).find(x => x?.id === id)
    return c ? (c.n || c.name || null) : null
  }
  const nameOf = id => {
    const info = exercise(id) || {}
    return { id, name: info.n || customName(id) || id, info }
  }

  const exercises = slots.map((s, i) => {
    const { info } = nameOf(s.id)
    const circuit = s.sg ? cleanCircuit(s.sgCircuit) : null
    const weight = Number(s.weight)
    const first = !i || slots[i - 1]?.sg !== s.sg
    const other = {}
    for (const [k, v] of Object.entries(s)) if (!NAMED.has(k) && !INTERNAL.has(k) && v !== undefined) other[k] = v
    const cardio = clean({
      minutes: s.min,
      // Stored in km/h; shown in the profile's speed unit, the way the app shows it (lib/speed.js).
      speed: s.speed ? toSpeed(s.speed, speedUnit) : undefined,
      speedUnit: s.speed ? speedUnit : undefined,
      incline: s.incline,
    })
    return clean({
      position: i + 1,
      exercise: clean({
        id: s.id,
        name: nameOf(s.id).name,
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
      perSide: s.side ? true : undefined,
      restSeconds: s.restSec,
      repHoldSeconds: s.repHold,
      warmupSets: s.warmupSets,
      warmup: s.warmup,
      warmupRows: Array.isArray(s.warmupRows) && s.warmupRows.length ? s.warmupRows : undefined,
      progression: s.prog || undefined,
      progressionStep: s.inc,
      progressionStepUnit: s.inc ? unit : undefined,
      bands: Array.isArray(s.bands) && s.bands.length ? s.bands : undefined,
      cardio: Object.keys(cardio).length ? cardio : undefined,
      trainingMax: s.tm ? clean({ value: s.tm, unit: s.tmU || unit, increment: s.tmInc }) : undefined,
      accumulation: s.accPct ? { percent: s.accPct } : undefined,
      intensification: s.intSets ? clean({ sets: s.intSets, reps: s.intReps, percent: s.intPct, sessionsToRaise: s.intWins }) : undefined,
      backOff: s.backoff ? clean({ percent: s.backoffPct, reps: s.backoffReps }) : undefined,
      toFailure: s.lastToFailure || s.failureSets ? clean({ lastSet: s.lastToFailure ? true : undefined, sets: s.failureSets || undefined }) : undefined,
      intensifier: s.intensifier || undefined,
      pyramid: s.pyramid || undefined,
      substitutes: Array.isArray(s.subs) && s.subs.length ? s.subs.map(id => ({ id, name: nameOf(id).name })) : undefined,
      substituteSettings: s.subCfg && Object.keys(s.subCfg).length ? s.subCfg : undefined,
      group: s.sg ? letters.get(s.sg) : undefined,
      groupName: s.sg && first ? (s.sgName || undefined) : undefined,
      groupRestSeconds: s.sg && first ? (s.sgRest || undefined) : undefined,
      groupGapSeconds: s.sg && first ? (s.sgGap || undefined) : undefined,
      circuit: circuit && first ? clean({
        mode: circuit.mode,
        everySeconds: circuit.every,
        intervals: circuit.count,
        rounds: circuit.rounds,
        capSeconds: circuit.cap,
        workSeconds: circuit.work,
        restSeconds: circuit.rest,
        gapSeconds: circuit.gap,
        program: circuit.program,
        level: circuit.level,
      }) : undefined,
      note: s.note || undefined,
      other: Object.keys(other).length ? other : undefined,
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
