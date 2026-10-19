import type { AiAssessment, Level, OverallLevel, TraceResult } from '../types'
import type { AggregateMetrics } from './metrics'

export type Lv = 'g' | 'a' | 'r' | 'n'

// Colour is never the only signal: each level also has a symbol and a word.
export const LV: Record<Lv, { dot: string; tint: string; ink: string; sym: string; rate: string }> = {
  g: { dot: '#3F9D62', tint: '#E4F4E8', ink: '#1E5A33', sym: '●', rate: 'On track' },
  a: { dot: '#D9A441', tint: '#FBF1D6', ink: '#5C4410', sym: '▲', rate: 'Watch' },
  r: { dot: '#D6493F', tint: '#FBE6E3', ink: '#8A2A22', sym: '■', rate: 'Review' },
  n: { dot: '#9a958a', tint: '#EFEBE2', ink: '#4a4750', sym: '–', rate: 'No data' },
}

export interface Card {
  glyph: string
  gs: number
  title: string
  /** short name for flags and charts */
  short: string
  l: Lv
  /** 0-100, higher is better; null when there is no data */
  score: number | null
  line: string
  src: 'ai' | 'pen'
}

/** Default score for a level when no number is available (same values as the design prototype). */
export const LEVEL_SCORE: Record<Lv, number | null> = { g: 88, a: 58, r: 28, n: null }

const fromAi = (l: Level): Lv => (l === 'good' ? 'g' : l === 'watch' ? 'a' : 'r')
const rank: Record<Lv, number> = { g: 0, a: 1, r: 2, n: -1 }
const NO_DATA = 'Not enough writing to check this.'

/** The eight skill cards of the design. Some come from the AI's review, some from pen data. */
export function buildCards(ai: AiAssessment | null, agg: AggregateMetrics, trace: TraceResult | undefined, shape: string, aiMissing = false): Card[] {
  const aiCard = (glyph: string, gs: number, title: string, short: string, keys: (keyof AiAssessment)[]): Card => {
    if (!ai) return { glyph, gs, title, short, l: 'n', score: null, line: aiMissing ? 'The AI review is not ready yet.' : NO_DATA, src: 'ai' }
    const items = keys.map((k) => ai[k] as { level: Level; explanation: string; score?: number })
    const worst = items.reduce((a, b) => (rank[fromAi(b.level)] > rank[fromAi(a.level)] ? b : a))
    const nums = items.map((i) => i.score).filter((n): n is number => typeof n === 'number')
    const l = fromAi(worst.level)
    const score = nums.length === items.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : LEVEL_SCORE[l]
    return { glyph, gs, title, short, l, score, line: worst.explanation, src: 'ai' }
  }

  let tracing: Card = { glyph: '☆', gs: 26, title: 'Tracing accuracy', short: 'Tracing', l: 'n', score: null, line: NO_DATA, src: 'pen' }
  if (trace) {
    const l: Lv = trace.acc >= 80 && trace.cov >= 80 ? 'g' : trace.acc >= 55 && trace.cov >= 50 ? 'a' : 'r'
    tracing = { ...tracing, l, score: Math.round((trace.acc + trace.cov) / 2), line: `Stayed on the line ${Math.round(trace.acc)}% of the time and traced ${Math.round(trace.cov)}% of the ${shape}.` }
  }

  let speed: Card = { glyph: 'lpm', gs: 16, title: 'Speed and pauses', short: 'Speed', l: 'n', score: null, line: NO_DATA, src: 'pen' }
  if (agg.lettersPerMinute != null) {
    const lpm = Math.round(agg.lettersPerMinute)
    const p = agg.longPauseCount
    const l: Lv = lpm < 6 || p >= 5 ? 'r' : lpm < 12 || p >= 2 ? 'a' : 'g'
    speed = { ...speed, l, score: LEVEL_SCORE[l], line: `About ${lpm} letters a minute, with ${p} long pause${p === 1 ? '' : 's'}.` }
  }

  let pressure: Card = { glyph: '~', gs: 28, title: 'Pen pressure and grip', short: 'Pressure', l: 'n', score: null, line: NO_DATA, src: 'pen' }
  if (!agg.pressureSupported) pressure = { ...pressure, line: 'No pressure data. Use a stylus on a tablet.' }
  else {
    const sd = agg.pressureVariation * agg.avgPressure
    const l: Lv = sd < 0.18 ? 'g' : sd < 0.28 ? 'a' : 'r'
    pressure = { ...pressure, l, score: LEVEL_SCORE[l], line: l === 'g' ? 'Pressure is even and the pen is held steadily.' : 'Pressure changes a lot while writing.' }
  }

  return [
    aiCard('Aa', 20, 'Letter formation and legibility', 'Letter formation', ['letterFormation', 'legibility']),
    aiCard('≡', 26, 'Size and staying on the line', 'Size and line', ['sizeConsistency', 'stayingOnLine']),
    tracing,
    aiCard('↔', 26, 'Spacing', 'Spacing', ['spacing']),
    aiCard('b/d', 17, 'Letter reversals', 'Letter reversals', ['letterReversals']),
    speed,
    pressure,
    aiCard('Abc', 17, 'Spelling', 'Spelling', ['spelling']),
  ]
}

const OV: Record<OverallLevel, Lv> = { Typical: 'g', 'Some areas to watch': 'a', 'Recommend specialist review': 'r' }

export interface OverallView { l: Lv; title: string; text: string; adjusted: boolean }

const TITLE: Record<'g' | 'a' | 'r', OverallLevel> = { g: 'Typical', a: 'Some areas to watch', r: 'Recommend specialist review' }

/**
 * The overall verdict. It follows the AI, but is never milder than the skill cards show
 * (any "Review" or two "Watch" cards rule out "Typical"; three "Review" cards mean specialist review).
 */
export function overallView(ai: AiAssessment | null, name: string, aiMissing = false, cards: Card[] = []): OverallView {
  if (!ai && aiMissing)
    return {
      l: 'n', title: 'AI review not ready', adjusted: false,
      text: 'The pen measurements and your samples are below. The AI part (letters, spelling, reversals and the summary) is not available yet.',
    }
  if (!ai)
    return {
      l: 'n', title: 'Not enough writing yet', adjusted: false,
      text: 'There was too little writing to give a summary. Retake the test and write a little more in each task.',
    }
  const base = OV[ai.overall.level]
  const reviews = cards.filter((c) => c.l === 'r').length
  const watches = cards.filter((c) => c.l === 'a').length
  let l: 'g' | 'a' | 'r' = base as 'g' | 'a' | 'r'
  if (l === 'g' && (reviews >= 1 || watches >= 2)) l = 'a'
  if (l === 'a' && reviews >= 3) l = 'r'
  const adjusted = l !== base
  const summary = ai.overall.summary.replace(/\bThe child\b/g, name)
  return {
    l, title: TITLE[l], adjusted,
    text: adjusted ? `${summary} The detailed checks below found more difficulty than this summary suggests, so the result has been raised to "${TITLE[l]}".` : summary,
  }
}

const RANGE: Record<Lv, [number, number]> = { g: [75, 100], a: [45, 74], r: [0, 44], n: [0, 100] }
const clamp = (v: number, l: Lv) => Math.max(RANGE[l][0], Math.min(RANGE[l][1], v))

/** Make every card agree with the deterministic checks (only ever makes a card stricter). */
export function reconcileCards(cards: Card[], checks: { dictation?: { correct: number; total: number; level: Lv }; flipped: string[]; age: number }): Card[] {
  return cards.map((c) => {
    if (c.l === 'n') return c
    if (c.short === 'Spelling' && checks.dictation && rank[checks.dictation.level] > rank[c.l]) {
      const l = checks.dictation.level
      return { ...c, l, score: clamp(c.score ?? LEVEL_SCORE[l]!, l), line: `Only ${checks.dictation.correct} of ${checks.dictation.total} dictated words were spelled correctly.` }
    }
    if (c.short === 'Letter reversals' && checks.age >= 8 && checks.flipped.length) {
      const l: Lv = checks.flipped.length >= 3 ? 'r' : 'a'
      if (rank[l] > rank[c.l]) return { ...c, l, score: clamp(c.score ?? LEVEL_SCORE[l]!, l), line: `Letters written the wrong way round: ${checks.flipped.join(', ')}.` }
    }
    return c
  })
}


const levelOfScore = (v: number): Lv => (v >= 75 ? 'g' : v >= 45 ? 'a' : 'r')

export function overallScore(ai: AiAssessment | null, cards: Card[], l: Lv): number | null {
  const known = cards.filter((c) => c.score !== null)
  const avg = known.length ? Math.round(known.reduce((a, c) => a + (c.score as number), 0) / known.length) : null
  // without the AI there is no overall verdict, so no overall score either
  if (!ai) return null
  const v = ai.overall.score ?? avg
  return v === null || l === 'n' ? v : clamp(v, l)
}

export interface GroupBar { title: string; sub: string; score: number | null; l: Lv }
export interface AssessmentView {
  l: Lv
  risk: string
  referral: string
  nextSteps: string
  groups: GroupBar[]
  flags: Card[]
}

const FALLBACK: Record<Lv, [string, string, string]> = {
  g: ['Low concern', 'No professional evaluation needed now', 'Writing looks typical for this screening. Keep practising and re-screen in a few months.'],
  a: ['Some concern', 'Monitor, evaluation if it continues', 'Practise the ideas below and re-screen in 4 to 6 weeks. If the same areas stay flagged, ask a teacher or doctor about an evaluation.'],
  r: ['Higher concern', 'Professional evaluation recommended', "Several areas need attention. Share this report with your child's doctor or school, and ask about an occupational therapist or educational psychologist."],
  n: ['Not enough data', 'Finish all tasks to get an assessment', 'The child needs to write more before this screening can give a result.'],
}

/** The "Assessment" block of the design: risk, referral advice, three group bars and flagged areas. */
export function buildAssessment(ai: AiAssessment | null, cards: Card[], l: Lv, adjusted = false): AssessmentView {
  const [risk, referral, next] = FALLBACK[l]
  // if the verdict was raised, the AI's own advice no longer matches it
  const own = adjusted ? undefined : ai?.assessment
  const groups: [string, string, number[]][] = [
    ['Motor control', 'Line, tracing, pen pressure', [1, 2, 6]],
    ['Letters and spelling', 'Formation, reversals, spelling', [0, 4, 7]],
    ['Pace and spacing', 'Speed, pauses, word gaps', [3, 5]],
  ]
  return {
    l,
    risk: own?.risk ?? risk,
    referral: own?.referral ?? referral,
    nextSteps: own?.nextSteps ?? next,
    groups: groups.map(([title, sub, ix]) => {
      const ks = ix.map((i) => cards[i]).filter((c) => c && c.score !== null)
      const score = ks.length ? Math.round(ks.reduce((a, c) => a + (c.score as number), 0) / ks.length) : null
      return { title, sub, score, l: score === null ? 'n' : levelOfScore(score) }
    }),
    flags: cards.filter((c) => c.l === 'a' || c.l === 'r'),
  }
}
