// A routine as a plain JSON document, for reading elsewhere (an AI, a spreadsheet, a backup by
// hand). It carries the exercises with their sets, reps, weights, rests, progression, cardio and
// superset or EMOM groups, and a few facts about the routine. No pictures, no videos: the exercise
// media are licensed separately (NOTICE.md), so only the text of the catalogue goes in.
//
// `exercise(id)` gives the catalogue record (or the user's own exercise) for a slot's id, so the
// module stays free of the library and is tested on its own (routine-export.test.js).
import { cleanCircuit } from './circuit.js'
import { toSpeed } from './speed.js'

export const ROUTINE_EXPORT_FORMAT = 'opengym-routine'
export const ROUTINE_EXPORT_VERSION = 1

/** The catalogue fields the export reads (types/library.ts Exercise, the short names). */
export interface ExerciseInfo {
  n?: string
  bp?: string | null
  eq?: string
  tg?: string
  sm?: string[] | string
}

type Json = string | number | boolean | null | Json[] | { [key: string]: Json }
type Dict = Record<string, unknown>

const clean = (o: Dict): Dict => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''))

// Group letters A … Z, then AA, AB … , in the order the groups first appear in the routine.
export function groupLetter(n: number): string {
  let s = ''
  for (let k = n + 1; k > 0; k = Math.floor((k - 1) / 26)) s = String.fromCharCode(65 + ((k - 1) % 26)) + s
  return s
}

function groupLetters(ex: Dict[]): Map<string, string> {
  const letters = new Map<string, string>()
  for (const s of ex) {
    const sg = typeof s.sg === 'string' ? s.sg : null
    if (sg && !letters.has(sg)) letters.set(sg, groupLetter(letters.size))
  }
  return letters
}

// Slot keys the export names itself. sg, sgCircuit and the group's name and rests are written by
// the group; the rest are bookkeeping or the pre-set, which the export leaves out.
const NAMED = new Set(['id', 'sets', 'reps', 'repsMin', 'repsMax', 'setsMax', 'sec', 'm', 'weight', 'mode', 'bodyweight', 'side',
  'note', 'sg', 'sgCircuit', 'sgName', 'sgRest', 'sgGap', 'prog', 'inc', 'restSec', 'repHold', 'warmup', 'warmupRows',
  'warmupSets', 'bands', 'min', 'speed', 'incline', 'tm', 'tmU', 'tmInc', 'accPct', 'intSets', 'intReps', 'intPct',
  'intWins', 'backoff', 'backoffPct', 'backoffReps', 'lastToFailure', 'failureSets', 'intensifier', 'pyramid', 'subs',
  'subCfg', 'tempo', 'level', 'dbLoad', 'warmupRestSec', 'nextRestSec', 'sideRestSec', 'pyramidRest', 'deloadFactor'])
const INTERNAL = new Set(['_ts', '_f', 'preType'])

const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
const str = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined)

export function routineExport(
  routine: Dict | null | undefined,
  S: Dict | null | undefined,
  { exercise = (_id: string): ExerciseInfo | null => null, now = new Date() }: { exercise?: (id: string) => ExerciseInfo | null; now?: Date } = {},
): Json {
  const unit = S?.unit === 'lb' ? 'lb' : 'kg'
  const speedUnit = S?.speedUnit === 'mph' ? 'mph' : 'kmh'
  const slots = (Array.isArray(routine?.ex) ? routine!.ex as unknown[] : []).filter((s): s is Dict => !!s && typeof s === 'object')
  const letters = groupLetters(slots)
  const customName = (id: string): string | null => {
    const list = Array.isArray(S?.customEx) ? S!.customEx as Dict[] : []
    const c = list.find(x => x?.id === id)
    return c ? (str(c.n) || str(c.name) || null) : null
  }
  const nameOf = (id: string): string => exercise(id)?.n || customName(id) || id

  const exercises = slots.map((s, i) => {
    const id = String(s.id)
    const info = exercise(id) || {}
    const circuit = s.sg ? cleanCircuit(s.sgCircuit as never) as Dict | null : null
    const weight = num(s.weight)
    const first = !i || slots[i - 1]?.sg !== s.sg
    const other: Dict = {}
    for (const [k, v] of Object.entries(s)) if (!NAMED.has(k) && !INTERNAL.has(k) && v !== undefined) other[k] = v
    const speed = num(s.speed)
    const cardio = clean({
      minutes: num(s.min),
      // Stored in km/h; shown in the profile's speed unit, the way the app shows it (lib/speed.js).
      speed: speed !== undefined ? toSpeed(speed, speedUnit) : undefined,
      speedUnit: speed !== undefined ? speedUnit : undefined,
      incline: num(s.incline),
    })
    const sg = typeof s.sg === 'string' ? s.sg : undefined
    return clean({
      position: i + 1,
      exercise: clean({
        id,
        name: nameOf(id),
        bodyPart: info.bp,
        equipment: info.eq,
        targetMuscle: info.tg,
      }),
      mode: str(s.mode) || 'reps',
      sets: num(s.sets),
      setsMax: num(s.setsMax),
      reps: num(s.reps),
      repsMin: num(s.repsMin),
      repsMax: num(s.repsMax),
      seconds: num(s.sec),
      metres: num(s.m),
      weight: weight !== undefined && weight > 0 ? weight : undefined,
      weightUnit: weight !== undefined && weight > 0 ? unit : undefined,
      bodyweight: s.bodyweight ? true : undefined,
      perSide: s.side ? true : undefined,
      dumbbellLoad: str(s.dbLoad),
      restSeconds: num(s.restSec),
      warmupRestSeconds: num(s.warmupRestSec),
      nextRestSeconds: num(s.nextRestSec),
      sideRestSeconds: num(s.sideRestSec),
      pyramidRestSeconds: num(s.pyramidRest),
      repHoldSeconds: num(s.repHold),
      warmupSets: num(s.warmupSets),
      warmup: s.warmup,
      warmupRows: Array.isArray(s.warmupRows) && s.warmupRows.length ? s.warmupRows : undefined,
      tempo: str(s.tempo),
      level: num(s.level),
      progression: str(s.prog),
      progressionStep: num(s.inc),
      progressionStepUnit: num(s.inc) !== undefined ? unit : undefined,
      deloadFactor: num(s.deloadFactor),
      bands: Array.isArray(s.bands) && s.bands.length ? s.bands : undefined,
      cardio: Object.keys(cardio).length ? cardio : undefined,
      trainingMax: num(s.tm) ? clean({ value: s.tm, unit: str(s.tmU) || unit, increment: num(s.tmInc) }) : undefined,
      accumulation: num(s.accPct) ? { percent: s.accPct } : undefined,
      intensification: num(s.intSets) ? clean({ sets: s.intSets, reps: num(s.intReps), percent: num(s.intPct), sessionsToRaise: num(s.intWins) }) : undefined,
      backOff: s.backoff ? clean({ percent: num(s.backoffPct), reps: num(s.backoffReps) }) : undefined,
      toFailure: s.lastToFailure || s.failureSets ? clean({ lastSet: s.lastToFailure ? true : undefined, sets: s.failureSets || undefined }) : undefined,
      intensifier: s.intensifier || undefined,
      pyramid: s.pyramid || undefined,
      substitutes: Array.isArray(s.subs) && s.subs.length ? s.subs.map(x => ({ id: String(x), name: nameOf(String(x)) })) : undefined,
      substituteSettings: s.subCfg && typeof s.subCfg === 'object' && Object.keys(s.subCfg as object).length ? s.subCfg : undefined,
      group: sg ? letters.get(sg) : undefined,
      groupName: sg && first ? (str(s.sgName)) : undefined,
      groupRestSeconds: sg && first ? (num(s.sgRest) || undefined) : undefined,
      groupGapSeconds: sg && first ? (num(s.sgGap) || undefined) : undefined,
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
      note: str(s.note),
      other: Object.keys(other).length ? other : undefined,
    })
  })

  return clean({
    format: ROUTINE_EXPORT_FORMAT,
    version: ROUTINE_EXPORT_VERSION,
    exportedAt: now.toISOString(),
    routine: clean({
      name: str(routine?.name) || '',
      note: str(routine?.note),
      folder: str(routine?.folder),
      progression: str(routine?.prog),
      exerciseCount: exercises.length,
    }),
    weightUnit: unit,
    exercises,
  }) as Json
}

// A file name an operating system and a person can both handle: the routine's name with its
// accents folded (Rückenübung becomes ruckenubung), only letters and digits, then the date.
export function exportFileName(routineName: string | null | undefined, date: string): string {
  const slug = String(routineName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
  return `opengym-${slug || 'routine'}-${date}.json`
}
