import type { AiAssessment, Level, TaskResult } from '../types'
import type { TaskDef } from './tasks'
import type { Lv } from './cards'

export interface DetailRow {
  kind: string
  l: Lv
  text: string
  src: 'ai' | 'pen'
}

export interface TaskDetail {
  n: number
  def: TaskDef
  r: TaskResult
  l: Lv
  headline: string
  asked: string
  written?: string
  words?: { expected: string; written: string; correct: boolean }[]
  rows: DetailRow[]
}

const fromAi = (l: Level): Lv => (l === 'good' ? 'g' : l === 'watch' ? 'a' : 'r')
const rank: Record<Lv, number> = { n: -1, g: 0, a: 1, r: 2 }
const worst = (ls: Lv[]): Lv => ls.reduce<Lv>((a, b) => (rank[b] > rank[a] ? b : a), 'n')

/** Measures taken from the pen data (no AI), phrased for the adult. */
function measuredRows(def: TaskDef, r: TaskResult): DetailRow[] {
  const s = r.stats
  const rows: DetailRow[] = []
  const pen = (kind: string, l: Lv, text: string) => rows.push({ kind, l, text, src: 'pen' })
  pen('shaky', s.shakiness === 'steady' ? 'g' : s.shakiness === 'slightly shaky' ? 'a' : 'r', `Pen movement was ${s.shakiness} (smoothness ${s.steadiness}/100).`)
  if (def.id === 'tracing') {
    if (r.trace) {
      const acc = Math.round(r.trace.acc)
      const cov = Math.round(r.trace.cov)
      pen('accuracy', acc >= 80 ? 'g' : acc >= 55 ? 'a' : 'r', `Stayed on the line ${acc}% of the time (${100 - acc}% outside).`)
      pen('coverage', cov >= 80 ? 'g' : cov >= 50 ? 'a' : 'r', `Traced ${cov}% of the ${def.shape}.`)
    }
    return rows
  }
  const on = 100 - s.offLinePct
  pen('alignment', s.offLinePct < 5 ? 'g' : s.offLinePct < 15 ? 'a' : 'r', `${on}% of the pen stayed inside its writing row.`)
  if (s.baselineDriftPx !== null) pen('baseline', s.baselineDriftPx < 10 ? 'g' : s.baselineDriftPx < 20 ? 'a' : 'r', `Letters sit about ${s.baselineDriftPx} px from the baseline on average.`)
  if (s.sizeVariationPct !== null) pen('size', s.sizeVariationPct < 60 ? 'g' : s.sizeVariationPct < 90 ? 'a' : 'r', `Letter height varies by ${s.sizeVariationPct}%.`)
  if (s.spacingVariationPct !== null) pen('spacing', s.spacingVariationPct < 100 ? 'g' : s.spacingVariationPct < 160 ? 'a' : 'r', `Gaps between letters vary by ${s.spacingVariationPct}%.`)
  if (s.reachedEdge) pen('overflow', 'a', 'Writing ran right to the edge of the page.')
  return rows
}

function asked(def: TaskDef): string {
  if (def.id === 'letters') return def.prompt
  if (def.id === 'copy') return `Copy: “${def.sentence}”`
  if (def.id === 'dictation') return `Words: ${def.words!.join(', ')}`
  return `Trace the ${def.shape}`
}

export function buildTaskDetails(tasks: TaskDef[], results: TaskResult[], ai: AiAssessment | null): TaskDetail[] {
  return results.map((r, i) => {
    const def = tasks.find((t) => t.id === r.taskId)!
    const rep = ai?.taskReports?.[r.taskId]
    const pen = measuredRows(def, r)
    const aiRows: DetailRow[] = (rep?.findings ?? []).map((f) => ({ kind: f.kind, l: fromAi(f.level), text: f.text, src: 'ai' as const }))
    return {
      n: i + 1,
      def,
      r,
      l: rep ? fromAi(rep.level) : worst(pen.map((p) => p.l)),
      headline: rep?.headline ?? 'Pen measurements only; no AI review for this task.',
      asked: asked(def),
      written: rep?.written,
      words: rep?.words,
      rows: [...aiRows, ...pen],
    }
  })
}
