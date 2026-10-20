import type { AiAssessment, Level, OverallLevel, TraceResult } from '../types'
import type { AggregateMetrics } from './metrics'
import { levelOf, type Scoring, type SkillKey } from './scoring'

export type Lv = 'g' | 'a' | 'r' | 'n'

// Colour is never the only signal: each level also has a symbol and a word.
export const LV: Record<Lv, { dot: string; tint: string; ink: string; sym: string; rate: string }> = {
  g: { dot: '#3F9D62', tint: '#E4F4E8', ink: '#1E5A33', sym: '●', rate: 'On track' },
  a: { dot: '#D9A441', tint: '#FBF1D6', ink: '#5C4410', sym: '▲', rate: 'Watch' },
  r: { dot: '#D6493F', tint: '#FBE6E3', ink: '#8A2A22', sym: '■', rate: 'Review' },
  n: { dot: '#9a958a', tint: '#EFEBE2', ink: '#4a4750', sym: '–', rate: 'No data' },
}

export interface Card {
  key: SkillKey
  glyph: string
  gs: number
  title: string
  /** short name for flags and charts */
  short: string
  l: Lv
  /** 0-100, higher is better; null when there is no data */
  score: number | null
  /** share of the total score, 0-1 */
  weight: number
  line: string
  /** ai = AI review, pen = measured, check = reading compared with the answer, mix = AI + measured */
  src: 'ai' | 'pen' | 'check' | 'mix'
}

const NO_DATA = 'Not enough writing to check this.'

/** The eight skill cards of the design, scored by scoreAssessment (see scoring.ts). */
export function buildCards(sc: Scoring, ai: AiAssessment | null, agg: AggregateMetrics, trace: TraceResult | undefined, shape: string, age: number, flipped: string[], dictation: { correct: number; total: number } | undefined, copy: { correct: number; total: number; mode: string } | undefined, aiMissing = false): Card[] {
  const wait = aiMissing ? 'The AI review is not ready yet.' : NO_DATA
  const aiLine = (keys: (keyof AiAssessment)[]) => {
    if (!ai) return null
    const items = keys.map((k) => ai[k] as { level: Level; explanation: string })
    const order: Record<Level, number> = { good: 0, watch: 1, concern: 2 }
    return items.reduce((a, b) => (order[b.level] > order[a.level] ? b : a)).explanation
  }
  const card = (key: SkillKey, glyph: string, gs: number, title: string, short: string, src: Card['src'], line: string | null): Card => {
    const { score, weight } = sc.skills[key]
    return { key, glyph, gs, title, short, src, weight, score, l: score === null ? 'n' : levelOf(score), line: score === null ? wait : line ?? NO_DATA }
  }
  const lpm = agg.lettersPerMinute != null ? Math.round(agg.lettersPerMinute) : null
  const steady = agg.steadiness
  const spell = [dictation ? `${dictation.correct} of ${dictation.total} dictated words` : '', copy && copy.mode === 'words' ? `${copy.correct} of ${copy.total} copied words` : ''].filter(Boolean).join(' and ')
  return [
    card('formation', 'Aa', 20, 'Letter formation and legibility', 'Letter formation', 'mix', aiLine(['letterFormation', 'legibility'])),
    card('sizeLine', '≡', 26, 'Size and staying on the line', 'Size and line', 'mix', aiLine(['sizeConsistency', 'stayingOnLine'])),
    card('tracing', '☆', 26, 'Tracing accuracy', 'Tracing', 'pen', trace ? `Stayed on the line ${Math.round(trace.acc)}% of the time and traced ${Math.round(trace.cov)}% of the ${shape}.` : null),
    card('spacing', '↔', 26, 'Spacing', 'Spacing', 'mix', aiLine(['spacing'])),
    card('reversals', 'b/d', 17, 'Letter reversals', 'Letter reversals', 'check', flipped.length ? `Written the wrong way round: ${flipped.join(', ')}.${age < 8 ? ' This is common before age 8.' : ''}` : 'No letters written the wrong way round.'),
    card('speed', 'lpm', 16, 'Speed and pauses', 'Speed', 'pen', lpm != null ? `About ${lpm} letters a minute, with ${agg.longPauseCount} long pause${agg.longPauseCount === 1 ? '' : 's'}.` : null),
    card('pen', '~', 28, 'Pen control', 'Pen control', 'pen', `Smoothness ${steady}/100${agg.pressureSupported ? `; pressure ${agg.pressureVariation * agg.avgPressure < 0.18 ? 'is even' : 'changes a lot'}` : ''}.`),
    card('spelling', 'Abc', 17, 'Spelling', 'Spelling', 'check', spell ? `Spelled correctly: ${spell}.` : null),
  ]
}

const OV: Record<OverallLevel, Lv> = { Typical: 'g', 'Some areas to watch': 'a', 'Recommend specialist review': 'r' }

export interface OverallView { l: Lv; title: string; text: string; adjusted: boolean }

const TITLE: Record<'g' | 'a' | 'r', OverallLevel> = { g: 'Typical', a: 'Some areas to watch', r: 'Recommend specialist review' }

/**
 * The overall verdict comes from the total score (75+ Typical, 45-74 Some areas to watch, under 45
 * specialist review). A strong average cannot hide a problem: any skill at "Review" or two at "Watch"
 * rule out "Typical", and three skills at "Review" mean specialist review.
 */
export function overallView(ai: AiAssessment | null, name: string, aiMissing: boolean, cards: Card[], sc: Scoring): OverallView {
  if (sc.missing.length)
    return {
      l: 'n', title: 'Not all tasks were done', adjusted: false,
      text: `${sc.missing.join(', ')} ${sc.missing.length > 1 ? 'were' : 'was'} not finished, so there is no total score. Retake the test and finish all four tasks.`,
    }
  if (sc.total === null)
    return {
      l: 'n', title: 'AI review not ready', adjusted: false,
      text: aiMissing || !ai
        ? 'The pen measurements and your samples are below. The total score needs the AI reading of the letters and words, which is not available yet.'
        : 'There was too little writing to give a total score. Retake the test and write a little more in each task.',
    }
  let l: 'g' | 'a' | 'r' = levelOf(sc.total)
  const reviews = cards.filter((c) => c.l === 'r').length
  const watches = cards.filter((c) => c.l === 'a').length
  if (l === 'g' && (reviews >= 1 || watches >= 2)) l = 'a'
  if (l === 'a' && reviews >= 3) l = 'r'
  const fromAi = ai ? OV[ai.overall.level] : null
  const adjusted = fromAi !== null && l !== fromAi
  const summary = ai ? ai.overall.summary.replace(/\bThe child\b/g, name) : ''
  return {
    l, title: TITLE[l], adjusted,
    text: !ai ? `${name}'s writing was scored from the pen measurements and the checks below.`
      : adjusted ? `${summary} Based on the weighted scores of all four tasks, the result is “${TITLE[l]}”.` : summary,
  }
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
      const ks = ix.map((i) => cards[i]).filter((c) => c && c.score !== null && c.weight > 0)
      const w = ks.reduce((a, c) => a + c.weight, 0)
      const score = w ? Math.round(ks.reduce((a, c) => a + (c.score as number) * c.weight, 0) / w) : null
      return { title, sub, score, l: score === null ? 'n' : levelOf(score) }
    }),
    flags: cards.filter((c) => c.l === 'a' || c.l === 'r'),
  }
}
