import type { AiAssessment, Level, OverallLevel } from '../types'

export const SKILLS: { key: Exclude<keyof AiAssessment, 'overall' | 'tips' | 'sampleNotes'>; title: string; glyph: string; gs: number }[] = [
  { key: 'legibility', title: 'Legibility', glyph: 'Aa', gs: 20 },
  { key: 'letterFormation', title: 'Letter formation', glyph: 'ab', gs: 20 },
  { key: 'sizeConsistency', title: 'Size consistency', glyph: '↕', gs: 26 },
  { key: 'stayingOnLine', title: 'Staying on the line', glyph: '≡', gs: 26 },
  { key: 'spacing', title: 'Spacing', glyph: '↔', gs: 26 },
  { key: 'letterReversals', title: 'Letter reversals (b/d, p/q)', glyph: 'b/d', gs: 17 },
  { key: 'spelling', title: 'Spelling', glyph: 'Abc', gs: 17 },
]

// Colour is never the only signal: each level also has a symbol and a word.
export const LEVEL_STYLE: Record<Level, { word: string; sym: string; bar: string; tint: string; ink: string; text: string }> = {
  good: { word: 'On track', sym: '●', bar: 'border-t-good', tint: 'bg-good-tint', ink: 'text-good-ink', text: '#3F9D62' },
  watch: { word: 'Watch', sym: '▲', bar: 'border-t-watch', tint: 'bg-watch-tint', ink: 'text-watch-ink', text: '#D9A441' },
  concern: { word: 'Review', sym: '■', bar: 'border-t-concern', tint: 'bg-concern-tint', ink: 'text-concern-ink', text: '#D6493F' },
}

export const OVERALL_STYLE: Record<OverallLevel, { box: string; title: string; pill: string; mark: string }> = {
  Typical: { box: 'bg-good-tint border-good', title: 'text-good-ink', pill: 'bg-good text-white', mark: 'bg-good text-white' },
  'Some areas to watch': { box: 'bg-watch-tint border-watch', title: 'text-watch-ink', pill: 'bg-watch text-[#2e2100]', mark: 'bg-watch text-[#3b2b00]' },
  'Recommend specialist review': { box: 'bg-concern-tint border-concern', title: 'text-concern-ink', pill: 'bg-concern text-white', mark: 'bg-concern text-white' },
}
