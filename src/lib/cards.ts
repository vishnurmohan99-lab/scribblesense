import type { AiAssessment, Level, OverallLevel, TraceResult } from '../types'
import type { AggregateMetrics } from './metrics'
import { levelOf, speedNorm, type Scoring, type SkillKey } from './scoring'

export type Lv = 'g' | 'a' | 'r' | 'n'

// Colour is never the only signal: each level also has a symbol and a word.
export const LV: Record<Lv, { dot: string; tint: string; ink: string; sym: string; rate: string }> = {
  g: { dot: '#3F9D62', tint: '#E4F4E8', ink: '#1E5A33', sym: '●', rate: 'Within range' },
  a: { dot: '#D9A441', tint: '#FBF1D6', ink: '#5C4410', sym: '▲', rate: 'Monitor' },
  r: { dot: '#D6493F', tint: '#FBE6E3', ink: '#8A2A22', sym: '■', rate: 'Concern' },
  n: { dot: '#9a958a', tint: '#EFEBE2', ink: '#4a4750', sym: '–', rate: 'Not assessed' },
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

const NO_DATA = 'Not enough writing to assess this.'

/** The eight skill cards of the design, scored by scoreAssessment (see scoring.ts). */
export function buildCards(sc: Scoring, ai: AiAssessment | null, agg: AggregateMetrics, trace: TraceResult | undefined, shape: string, age: number, flipped: string[], dictation: { correct: number; total: number } | undefined, copy: { correct: number; total: number; mode: string } | undefined, aiMissing = false): Card[] {
  const wait = aiMissing ? 'Awaiting the AI reading of the samples.' : NO_DATA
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
  const quality = steady >= 85 ? 'smooth, well-controlled line quality' : steady >= 72 ? 'mildly irregular line quality' : 'irregular, tremor-like line quality'
  const spell = [dictation ? `dictation ${dictation.correct}/${dictation.total} words correct` : '', copy && copy.mode === 'words' ? `copying ${copy.correct}/${copy.total} words accurate` : ''].filter(Boolean).join('; ')
  const pauses = agg.longPauseCount ? `; ${agg.longPauseCount} pause${agg.longPauseCount > 1 ? 's' : ''} longer than 5 seconds` : ''
  return [
    card('formation', 'Aa', 20, 'Letter formation and legibility', 'Letter formation', 'mix', aiLine(['letterFormation', 'legibility'])),
    card('sizeLine', '≡', 26, 'Letter sizing and baseline alignment', 'Sizing and alignment', 'mix', aiLine(['sizeConsistency', 'stayingOnLine'])),
    card('tracing', '☆', 26, 'Visual-motor accuracy (tracing)', 'Tracing', 'pen', trace ? `Remained on the guide line ${Math.round(trace.acc)}% of the time; ${Math.round(trace.cov)}% of the ${shape} completed.` : null),
    card('spacing', '↔', 26, 'Letter and word spacing', 'Spacing', 'mix', aiLine(['spacing'])),
    card('reversals', 'b/d', 17, 'Letter reversals', 'Letter reversals', 'check', flipped.length
      ? `Reversed letter forms observed: ${flipped.join(', ')}. ${age >= 8 ? 'Reversals that persist beyond about age 7–8 warrant monitoring.' : 'Reversals are still common at this age and usually resolve by about 7–8.'}`
      : 'No reversed letter forms observed.'),
    card('speed', 'lpm', 16, 'Handwriting speed', 'Speed', 'pen', lpm != null ? `Approximately ${lpm} letters per minute on the alphabet and copying tasks (typical copying speed at age ${age}: about ${speedNorm(age)})${pauses}.` : null),
    card('pen', '~', 28, 'Pencil control (line quality and pressure)', 'Pencil control', 'pen', `Line smoothness ${steady}/100, ${quality}${agg.pressureSupported ? `; pen pressure ${agg.pressureVariation * agg.avgPressure < 0.18 ? 'consistent' : 'variable'}` : ''}.`),
    card('spelling', 'Abc', 17, 'Spelling accuracy', 'Spelling', 'check', spell ? `${spell.charAt(0).toUpperCase()}${spell.slice(1)}.` : null),
  ]
}

const OV: Record<OverallLevel, Lv> = { Typical: 'g', 'Some areas to watch': 'a', 'Recommend specialist review': 'r' }

export interface OverallView { l: Lv; title: string; text: string; adjusted: boolean }

/** How each outcome is worded in the report (the AI uses its own short names). */
export const TITLE: Record<'g' | 'a' | 'r', string> = {
  g: 'Within the expected range',
  a: 'Some difficulties: monitor and support',
  r: 'Further assessment recommended',
}

/**
 * The outcome comes from the total score (75+ within the expected range, 45-74 some difficulties,
 * under 45 further assessment). A strong average cannot hide a problem: any skill of concern or two
 * to monitor rule out "within the expected range", and three skills of concern mean further assessment.
 */
export function overallView(ai: AiAssessment | null, name: string, aiMissing: boolean, cards: Card[], sc: Scoring): OverallView {
  if (sc.missing.length)
    return {
      l: 'n', title: 'Screening incomplete', adjusted: false,
      text: `${sc.missing.join(', ')} ${sc.missing.length > 1 ? 'were' : 'was'} not completed. A total score is only given when all four tasks are completed, so please repeat the screening.`,
    }
  if (sc.total === null)
    return {
      l: 'n', title: 'Awaiting AI reading', adjusted: false,
      text: aiMissing || !ai
        ? 'Pen measurements are shown below. The total score also needs the AI reading of the letters and words, which is not yet available.'
        : 'There was too little writing to calculate a total score. Please repeat the screening.',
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
      : adjusted ? `${summary} On the weighted scoring of all four tasks, the outcome is: ${TITLE[l].toLowerCase()}.` : summary,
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

/**
 * Advice for each outcome, written to match UK practice: support starts in school (class teacher and
 * SENCo), usually for about a term, before a referral to children's occupational therapy; an educational
 * psychologist or specialist teacher is the route when spelling and written expression are affected.
 * Referral routes vary by local area.
 */
const FALLBACK: Record<Lv, [string, string, string]> = {
  g: ['Low concern', 'No further assessment indicated at this time',
    'Handwriting on this screening is within the expected range for age. Continue regular writing practice; re-screen in 6 to 12 months or sooner if new concerns arise.'],
  a: ['Some concern', 'Monitor, with targeted support in school',
    'Share this report with the class teacher and the school SENCo. Put targeted handwriting support in place for about one term (around 12 weeks), then re-screen. If the same difficulties persist, ask the SENCo about a referral to a children\'s occupational therapist.'],
  r: ['Higher concern', 'Further assessment by a specialist recommended',
    'Share this report with the class teacher and the school SENCo, who can arrange support and advise on referral. A children\'s occupational therapist can assess fine-motor, visual-motor and handwriting skills; if spelling or written expression is also affected, ask about a specialist teacher or educational psychologist assessment. Referral routes (school, GP or paediatrician) vary by area.'],
  n: ['Not assessed', 'Complete all four tasks for an outcome', 'The screening needs all four tasks to be completed before an outcome can be given.'],
}

/** The "Assessment" block of the design: risk, referral advice, three group bars and flagged areas. */
export function buildAssessment(ai: AiAssessment | null, cards: Card[], l: Lv, adjusted = false): AssessmentView {
  // the advice is fixed, reviewed wording for each outcome (not generated), so it is always consistent
  void ai; void adjusted
  const [risk, referral, next] = FALLBACK[l]
  const groups: [string, string, number[]][] = [
    ['Motor control', 'Sizing and alignment, tracing, pencil control', [1, 2, 6]],
    ['Letters and spelling', 'Formation, reversals, spelling', [0, 4, 7]],
    ['Spacing and speed', 'Letter and word spacing, writing speed', [3, 5]],
  ]
  return {
    l,
    risk,
    referral,
    nextSteps: next,
    groups: groups.map(([title, sub, ix]) => {
      const ks = ix.map((i) => cards[i]).filter((c) => c && c.score !== null && c.weight > 0)
      const w = ks.reduce((a, c) => a + c.weight, 0)
      const score = w ? Math.round(ks.reduce((a, c) => a + (c.score as number) * c.weight, 0) / w) : null
      return { title, sub, score, l: score === null ? 'n' : levelOf(score) }
    }),
    flags: cards.filter((c) => c.l === 'a' || c.l === 'r'),
  }
}
