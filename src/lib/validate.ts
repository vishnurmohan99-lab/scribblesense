import type { AiAssessment, Level, OverallLevel } from '../types'

const LEVELS: Level[] = ['good', 'watch', 'concern']
const OVERALL: OverallLevel[] = ['Typical', 'Some areas to watch', 'Recommend specialist review']
const KEYS = [
  'legibility', 'letterFormation', 'sizeConsistency', 'stayingOnLine', 'spacing', 'letterReversals', 'spelling',
] as const

const RISKS = ['Low concern', 'Some concern', 'Higher concern']
const score = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : undefined)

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
    const sc = score(v.score)
    out[k] = { level: v.level, explanation, ...(sc !== undefined ? { score: sc } : {}) }
  }
  const o = raw.overall
  if (!isObj(o) || !OVERALL.includes(o.level as OverallLevel)) return null
  const summary = str(o.summary, 800)
  if (!summary) return null
  const osc = score(o.score)
  out.overall = { level: o.level, summary, ...(osc !== undefined ? { score: osc } : {}) }
  const a = raw.assessment
  if (isObj(a) && RISKS.includes(a.risk as string)) {
    const referral = str(a.referral, 120)
    const nextSteps = str(a.nextSteps, 320)
    if (referral && nextSteps) out.assessment = { risk: a.risk, referral, nextSteps }
  }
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
  const reports = cleanReports(raw.taskReports)
  if (reports) out.taskReports = reports
  return out as unknown as AiAssessment
}

const TASK_IDS = ['letters', 'copy', 'dictation', 'tracing']

/** a list of single letters (or very short strings) such as ["b", "d"] */
const shortList = (v: unknown): string[] | null =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x.trim()).map((x) => x.trim().slice(0, 4)).slice(0, 60) : null

/** Per-task findings are optional: anything malformed is dropped rather than failing the whole result. */
function cleanReports(raw: unknown): Record<string, unknown> | null {
  if (!isObj(raw)) return null
  const out: Record<string, unknown> = {}
  for (const id of TASK_IDS) {
    const r = raw[id]
    if (!isObj(r) || !LEVELS.includes(r.level as Level)) continue
    const headline = str(r.headline, 200)
    if (!headline) continue
    const findings = (Array.isArray(r.findings) ? r.findings : [])
      .map((f) => (isObj(f) && LEVELS.includes(f.level as Level) ? { kind: str(f.kind, 24), level: f.level, text: str(f.text, 160) } : null))
      .filter((f): f is { kind: string; level: Level; text: string } => !!f && !!f.kind && !!f.text)
      .slice(0, 8)
    const rep: Record<string, unknown> = { level: r.level, headline, findings }
    const written = str(r.written, 200)
    if (written) rep.written = written
    const read = str(r.read, 400)
    if (read) rep.read = read
    const flipped = shortList(r.flipped)
    if (flipped) rep.flipped = flipped
    const misshapen = shortList(r.misshapen)
    if (misshapen) rep.misshapen = misshapen
    if (Array.isArray(r.words)) {
      rep.words = r.words
        .map((w) => (isObj(w) ? { expected: str(w.expected, 24), written: typeof w.written === 'string' ? w.written.trim().slice(0, 30) : '' } : null))
        .filter((w): w is { expected: string; written: string } => !!w && !!w.expected)
        .slice(0, 8)
    }
    out[id] = rep
  }
  return Object.keys(out).length ? out : null
}
