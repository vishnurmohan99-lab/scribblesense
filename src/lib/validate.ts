import type { AiAssessment, Level, OverallLevel } from '../types'

const LEVELS: Level[] = ['good', 'watch', 'concern']
const OVERALL: OverallLevel[] = ['Typical', 'Some areas to watch', 'Recommend specialist review']
const KEYS = [
  'legibility', 'letterFormation', 'sizeConsistency', 'stayingOnLine', 'spacing', 'letterReversals', 'spelling',
] as const

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const str = (v: unknown, max = 400) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)

/** Returns a cleaned assessment, or null if the shape is wrong. Keep in sync with supabase/functions/analyse/index.ts */
export function validateAssessment(raw: unknown): AiAssessment | null {
  if (!isObj(raw)) return null
  const out: Record<string, unknown> = {}
  for (const k of KEYS) {
    const v = raw[k]
    if (!isObj(v) || !LEVELS.includes(v.level as Level)) return null
    const explanation = str(v.explanation)
    if (!explanation) return null
    out[k] = { level: v.level, explanation }
  }
  const o = raw.overall
  if (!isObj(o) || !OVERALL.includes(o.level as OverallLevel)) return null
  const summary = str(o.summary, 800)
  if (!summary) return null
  out.overall = { level: o.level, summary }
  if (!Array.isArray(raw.tips)) return null
  const tips = raw.tips
    .map((t) => (isObj(t) ? { title: str(t.title, 80), detail: str(t.detail, 400) } : null))
    .filter((t): t is { title: string; detail: string } => !!t && !!t.title && !!t.detail)
    .slice(0, 3)
  if (tips.length < 2) return null
  out.tips = tips
  if (isObj(raw.sampleNotes)) {
    const notes: Record<string, string> = {}
    for (const [k, v] of Object.entries(raw.sampleNotes)) {
      const s = str(v, 120)
      if (s) notes[k] = s
    }
    out.sampleNotes = notes
  }
  return out as unknown as AiAssessment
}
