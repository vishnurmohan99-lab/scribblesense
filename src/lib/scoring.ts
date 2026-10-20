import type { AiAssessment, Level, TaskResult } from '../types'
import type { TaskDef } from './tasks'
import type { TaskDetail } from './taskDetails'

/**
 * How the scores are worked out.
 *
 * 1. Every task is scored 0-100 from the dysgraphia traits it shows. Each trait (letter formation,
 *    spelling, reversals, size and line, spacing, pen control, speed, tracing) is scored 0-100 from
 *    measurements and checks (the AI only reads the writing and adds its view of letter shapes, size
 *    and spacing), then the traits are combined with the task's trait weights.
 * 2. The total score is the weighted average of the four task scores (TASK_WEIGHT).
 * 3. A skill score is the same trait averaged over the tasks that test it, weighted by how much each
 *    task counts. A skill's weight is its share of the total, so the skill weights add up to 100% and
 *    the skill scores give the same total (to within rounding).
 *
 * 75-100 = On track, 45-74 = Watch, 0-44 = Review. Screening heuristics, not a clinical scale.
 */

export type TaskId = TaskDef['id']
export type SkillKey = 'formation' | 'sizeLine' | 'tracing' | 'spacing' | 'reversals' | 'speed' | 'pen' | 'spelling'

/** How much each task counts towards the total. Dictation shows most: no model to copy from. */
export const TASK_WEIGHT: Record<TaskId, number> = { letters: 0.25, copy: 0.25, dictation: 0.3, tracing: 0.2 }

/** The traits each task tests and how much each counts within that task (each row adds up to 1). */
export const TRAIT_WEIGHT: Record<TaskId, Partial<Record<SkillKey, number>>> = {
  letters: { formation: 0.35, reversals: 0.2, sizeLine: 0.2, pen: 0.15, spacing: 0.05, speed: 0.05 },
  copy: { formation: 0.25, spelling: 0.2, sizeLine: 0.2, spacing: 0.15, pen: 0.1, speed: 0.05, reversals: 0.05 },
  dictation: { spelling: 0.4, sizeLine: 0.2, formation: 0.15, reversals: 0.1, pen: 0.1, spacing: 0.05 },
  tracing: { tracing: 0.7, pen: 0.3 },
}

export const SKILL_NAME: Record<SkillKey, string> = {
  formation: 'Letter formation', sizeLine: 'Sizing and alignment', tracing: 'Visual-motor accuracy', spacing: 'Spacing',
  reversals: 'Letter reversals', speed: 'Handwriting speed', pen: 'Pencil control', spelling: 'Spelling accuracy',
}

/**
 * Typical copying speed (letters a minute) by age. Guidance only, drawn from published copying norms:
 * Hedderly (1995) about 45 / 52 / 60 at ages 9 / 10 / 11, and Amundson's grade ranges (about 4-5 words a
 * minute in year 1-2 rising to 10-15 by year 5-6). A formal test such as the DASH-2 gives standard scores.
 */
const SPEED_NORM: Record<number, number> = { 6: 20, 7: 27, 8: 35, 9: 43, 10: 50, 11: 57, 12: 62 }
export const speedNorm = (age: number) => SPEED_NORM[Math.max(6, Math.min(12, age))]

export interface Trait { key: SkillKey; score: number; /** share within the task after missing traits are left out */ weight: number; note: string }
export interface TaskScore {
  taskId: TaskId
  /** 0-100, null if the task was not done */
  score: number | null
  /** share of the total */
  weight: number
  traits: Trait[]
}
export interface SkillScore { score: number | null; /** share of the total, 0-1 */ weight: number }
export interface Scoring {
  tasks: TaskScore[]
  skills: Record<SkillKey, SkillScore>
  total: number | null
  /** why there is no total: tasks not done, or the AI reading is not back yet */
  missing: string[]
  waitingForAi: boolean
}

const clamp = (v: number) => Math.max(0, Math.min(100, v))
const round = (v: number) => Math.round(v)
const LEVEL_SCORE: Record<Level, number> = { good: 88, watch: 58, concern: 28 }
export const levelOf = (v: number): 'g' | 'a' | 'r' => (v >= 75 ? 'g' : v >= 45 ? 'a' : 'r')

/** % of letters on the baseline / reaching the right height: 85%+ scores 100, 35% or less scores 0 */
const lineScore = (pct: number) => clamp(((pct - 35) / 50) * 100)
/** unevenness of gaps: 60% scores 75, 100% scores 45 */
const spacingScore = (v: number) => clamp(75 - 0.75 * (v - 60))
/** smoothness 85 scores 75 (steady), 72 scores 45 (shaky) */
const steadyScore = (s: number) => clamp(75 + (30 / 13) * (s - 85))
/** spread of pen pressure: 0.18 scores 75, 0.28 scores 45 */
const pressureScore = (sd: number) => clamp(75 - (sd - 0.18) * 300)
/** each letter written the wrong way round costs 20 points from age 8, 8 points before (it is common then) */
const reversalScore = (n: number, age: number) => clamp(100 - (age >= 8 ? 20 : 8) * n)
/** share of letters written / copied right: 100% scores 100, 85% scores 45 (Watch/Review line), 73% or less scores 0 */
const accuracyScore = (ratio: number) => clamp(100 - (1 - ratio) * 367)
/** share of words right: 100% scores 100, 80% scores 75, 60% scores 50, 20% or less scores 0 */
const spellingScore = (ratio: number) => clamp(100 - (1 - ratio) * 125)

function aiScore(ai: AiAssessment | null, keys: (keyof AiAssessment)[]): number | null {
  if (!ai) return null
  const xs = keys.map((k) => ai[k] as { level: Level; score?: number } | undefined).filter(Boolean) as { level: Level; score?: number }[]
  if (!xs.length) return null
  return xs.reduce((s, x) => s + (typeof x.score === 'number' ? x.score : LEVEL_SCORE[x.level]), 0) / xs.length
}

/** blend parts that exist: [score, weight][] -> score, or null if none exist */
function blend(parts: [number | null | undefined, number][]): number | null {
  const ok = parts.filter((p): p is [number, number] => typeof p[0] === 'number')
  const w = ok.reduce((s, p) => s + p[1], 0)
  return w ? ok.reduce((s, p) => s + p[0] * p[1], 0) / w : null
}

export function scoreAssessment(opts: {
  tasks: TaskDef[]
  results: TaskResult[]
  details: TaskDetail[]
  ai: AiAssessment | null
  age: number
  demo: boolean
}): Scoring {
  const { tasks, results, details, ai, age, demo } = opts
  const aiFormation = aiScore(ai, ['letterFormation', 'legibility'])
  const aiSize = aiScore(ai, ['sizeConsistency', 'stayingOnLine'])
  const aiSpacing = aiScore(ai, ['spacing'])
  // reversals are judged over the whole test: the same letter backwards in every task is one habit, not three
  const flipped = new Set<string>(details.flatMap((d) => d.flipped))
  const allFlips = [...flipped]
  const reversal: [number, string] = [reversalScore(flipped.size, age), allFlips.length ? `Reversed forms across all tasks: ${allFlips.join(', ')}` : 'No reversed letter forms']

  const taskScores: TaskScore[] = tasks.map((def) => {
    const r = results.find((x) => x.taskId === def.id)
    const d = details.find((x) => x.r.taskId === def.id)
    const weight = TASK_WEIGHT[def.id]
    if (!r || !d) return { taskId: def.id, score: null, weight, traits: [] }
    const s = r.stats, m = r.metrics
    const raw: Partial<Record<SkillKey, [number | null, string]>> = {}

    // pen control: smoothness, plus how even the pressure is when the pen reports it
    const sd = m.pressureVariation * m.avgPressure
    raw.pen = [clamp(steadyScore(m.steadiness) - (m.pressureSupported ? Math.max(0, 75 - pressureScore(sd)) * 0.5 : 0)),
      `Line smoothness ${m.steadiness}/100 (${s.shakiness === 'steady' ? 'controlled' : s.shakiness === 'slightly shaky' ? 'mildly irregular' : 'irregular'})${m.pressureSupported ? `, pressure ${sd < 0.18 ? 'consistent' : 'variable'}` : ''}`]

    if (def.id === 'tracing') {
      const t = r.trace
      raw.tracing = [t ? t.acc * 0.6 + t.cov * 0.4 : null, t ? `${round(t.acc)}% within the guide line, ${round(t.cov)}% of the ${def.shape} completed` : 'Not traced']
    } else {
      const line = s.baselinePct !== null && s.heightPct !== null ? lineScore((s.baselinePct + s.heightPct) / 2) : null
      raw.sizeLine = [blend([[line, 0.7], [aiSize, 0.3]]), s.baselinePct !== null ? `${s.baselinePct}% on the baseline, ${s.heightPct}% correctly sized` : 'Too little writing to measure']
      const gap = s.spacingVariationPct !== null ? spacingScore(s.spacingVariationPct) : null
      raw.spacing = [blend([[gap, 0.6], [aiSpacing, 0.4]]), s.spacingVariationPct !== null ? `Letter spacing varies by ${s.spacingVariationPct}%` : 'Too little writing to measure']
    }

    if (def.countsLetters && m.lettersPerMinute != null) {
      const norm = speedNorm(age)
      const sp = clamp(Math.min(100, (100 * m.lettersPerMinute) / norm - 8) - 10 * Math.max(0, m.longPauseCount - 1))
      raw.speed = [sp, `About ${round(m.lettersPerMinute)} letters per minute (typical at age ${age}: about ${norm})${m.longPauseCount ? `, ${m.longPauseCount} long pause${m.longPauseCount > 1 ? 's' : ''}` : ''}`]
    }

    if (def.id === 'letters' && d.letters && def.expectedLetters) {
      const L = d.letters, n = def.expectedLetters.length
      const found = n - L.missing.length
      const bad = L.misshapen.filter((c) => !L.missing.includes(c)).length
      raw.formation = [blend([[accuracyScore((found - 0.5 * bad) / n), 0.6], [aiFormation, 0.4]]), `${found} of ${n} letters produced${bad ? `, ${bad} poorly formed` : ''}`]
      raw.reversals = reversal
    } else if (def.id === 'letters') {
      raw.formation = [aiFormation, 'AI rating of letter formation']
    }

    if (def.id === 'copy') {
      const c = d.copy
      const letters = c ? accuracyScore(c.lettersRight / Math.max(1, c.lettersTotal)) : null
      raw.formation = [blend([[letters, 0.6], [aiFormation, 0.4]]), c ? `${c.lettersRight} of ${c.lettersTotal} letters reproduced in sequence` : 'AI rating of letter formation']
      if (c) raw.spelling = [c.mode === 'letters' ? letters : spellingScore(c.correct / c.total), c.mode === 'letters' ? 'Word boundaries unclear, assessed letter by letter' : `${c.correct} of ${c.total} words copied accurately`]
      raw.reversals = reversal
    }

    if (def.id === 'dictation') {
      const dc = d.dictation
      if (dc) raw.spelling = [spellingScore(dc.correct / dc.total), `${dc.correct} of ${dc.total} words spelled correctly`]
      raw.formation = [aiFormation, 'AI rating of letter formation']
      raw.reversals = reversal
    }

    // traits with no data (no AI yet, nothing to measure) are left out and the others share their weight
    const want = TRAIT_WEIGHT[def.id]
    const have = (Object.keys(want) as SkillKey[]).filter((k) => typeof raw[k]?.[0] === 'number')
    const sum = have.reduce((a, k) => a + want[k]!, 0)
    const traits: Trait[] = have.map((k) => ({ key: k, score: round(raw[k]![0] as number), weight: want[k]! / sum, note: raw[k]![1] }))
    const score = sum ? round(traits.reduce((a, t) => a + t.score * t.weight, 0)) : null
    return { taskId: def.id, score, weight, traits }
  })

  const missing = tasks.filter((t) => taskScores.find((x) => x.taskId === t.id)?.score == null).map((t) => t.label)
  // letters, copying and spelling can only be checked once the AI has read the writing
  const waitingForAi = !demo && !ai?.taskReports
  // from the task scores as shown, so the "how it is worked out" table adds up exactly
  const total = missing.length || waitingForAi ? null : round(taskScores.reduce((a, t) => a + (t.score as number) * t.weight, 0))

  const skills = {} as Record<SkillKey, SkillScore>
  for (const k of Object.keys(SKILL_NAME) as SkillKey[]) {
    let w = 0, v = 0
    for (const t of taskScores) for (const tr of t.traits) if (tr.key === k) { w += t.weight * tr.weight; v += t.weight * tr.weight * tr.score }
    skills[k] = { score: w ? round(v / w) : null, weight: w }
  }
  return { tasks: taskScores, skills, total, missing, waitingForAi }
}
