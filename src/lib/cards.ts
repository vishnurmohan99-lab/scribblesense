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
  l: Lv
  line: string
  src: 'ai' | 'pen'
}

const fromAi = (l: Level): Lv => (l === 'good' ? 'g' : l === 'watch' ? 'a' : 'r')
const rank: Record<Lv, number> = { g: 0, a: 1, r: 2, n: -1 }
const NO_DATA = 'Not enough writing to check this.'

/** The eight skill cards of the design. Some come from the AI's review, some from pen data. */
export function buildCards(ai: AiAssessment | null, agg: AggregateMetrics, trace: TraceResult | undefined, shape: string, aiMissing = false): Card[] {
  const aiCard = (glyph: string, gs: number, title: string, keys: (keyof AiAssessment)[]): Card => {
    if (!ai) return { glyph, gs, title, l: 'n', line: aiMissing ? 'The AI review is not ready yet.' : NO_DATA, src: 'ai' }
    const items = keys.map((k) => ai[k] as { level: Level; explanation: string })
    const worst = items.reduce((a, b) => (rank[fromAi(b.level)] > rank[fromAi(a.level)] ? b : a))
    return { glyph, gs, title, l: fromAi(worst.level), line: worst.explanation, src: 'ai' }
  }

  let tracing: Card = { glyph: '☆', gs: 26, title: 'Tracing accuracy', l: 'n', line: NO_DATA, src: 'pen' }
  if (trace) {
    const l: Lv = trace.acc >= 80 && trace.cov >= 80 ? 'g' : trace.acc >= 55 && trace.cov >= 50 ? 'a' : 'r'
    tracing = { ...tracing, l, line: `Stayed on the line ${Math.round(trace.acc)}% of the time and traced ${Math.round(trace.cov)}% of the ${shape}.` }
  }

  let speed: Card = { glyph: 'lpm', gs: 16, title: 'Speed and pauses', l: 'n', line: NO_DATA, src: 'pen' }
  if (agg.lettersPerMinute != null) {
    const lpm = Math.round(agg.lettersPerMinute)
    const p = agg.longPauseCount
    const l: Lv = lpm < 6 || p >= 5 ? 'r' : lpm < 12 || p >= 2 ? 'a' : 'g'
    speed = { ...speed, l, line: `About ${lpm} letters a minute, with ${p} long pause${p === 1 ? '' : 's'}.` }
  }

  let pressure: Card = { glyph: '~', gs: 28, title: 'Pen pressure and grip', l: 'n', line: NO_DATA, src: 'pen' }
  if (!agg.pressureSupported) pressure = { ...pressure, line: 'No pressure data. Use a stylus on a tablet.' }
  else {
    const sd = agg.pressureVariation * agg.avgPressure
    const l: Lv = sd < 0.18 ? 'g' : sd < 0.28 ? 'a' : 'r'
    pressure = { ...pressure, l, line: l === 'g' ? 'Pressure is even and the pen is held steadily.' : 'Pressure changes a lot while writing.' }
  }

  return [
    aiCard('Aa', 20, 'Letter formation and legibility', ['letterFormation', 'legibility']),
    aiCard('≡', 26, 'Size and staying on the line', ['sizeConsistency', 'stayingOnLine']),
    tracing,
    aiCard('↔', 26, 'Spacing', ['spacing']),
    aiCard('b/d', 17, 'Letter reversals', ['letterReversals']),
    speed,
    pressure,
    aiCard('Abc', 17, 'Spelling', ['spelling']),
  ]
}

const OV: Record<OverallLevel, Lv> = { Typical: 'g', 'Some areas to watch': 'a', 'Recommend specialist review': 'r' }

export function overallView(ai: AiAssessment | null, name: string, aiMissing = false): { l: Lv; title: string; text: string } {
  if (!ai && aiMissing)
    return {
      l: 'n', title: 'AI review not ready',
      text: 'The pen measurements and your samples are below. The AI part (letters, spelling, reversals and the summary) is not available yet.',
    }
  if (!ai)
    return {
      l: 'n', title: 'Not enough writing yet',
      text: 'There was too little writing to give a summary. Retake the test and write a little more in each task.',
    }
  return { l: OV[ai!.overall.level], title: ai!.overall.level, text: ai!.overall.summary.replace(/\bThe child\b/g, name) }
}
