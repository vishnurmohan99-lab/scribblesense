import type { Metrics, Stroke, TaskStats } from '../types'
import { isLetterSized, mean, median, sd, segmentGlyphs } from './glyphs'

export function shakinessOf(steadiness: number): TaskStats['shakiness'] {
  return steadiness >= 85 ? 'steady' : steadiness >= 72 ? 'slightly shaky' : 'shaky'
}

/**
 * Task-level measures from the pen data. `lined` tasks (letters, copy, dictation) are judged against the
 * guide lines of each writing card; the tracing task is judged against its outline instead.
 */
export function computeTaskStats(strokes: Stroke[], w: number, metrics: Metrics, lined: boolean, offPctTrace?: number, hasWords = true): TaskStats {
  const base = { steadiness: metrics.steadiness, shakiness: shakinessOf(metrics.steadiness) }
  if (!lined) {
    return {
      ...base, glyphs: 0, offLinePct: offPctTrace ?? 0, baselinePct: null, floating: 0, sunk: 0,
      heightPct: null, spacingVariationPct: null, rowsUsed: 0, reachedEdge: false,
    }
  }
  const all = segmentGlyphs(strokes)
  const letters = all.filter(isLetterSized)
  const pts = strokes.flatMap((s) => s.pts)
  const pct = (n: number) => Math.round((n / letters.length) * 100)

  // gaps between neighbouring letters; very wide gaps are word spaces and are left out
  const gaps: number[] = []
  for (let r = 0; r < 5; r++) {
    const row = letters.filter((g) => g.row === r).sort((a, b) => a.x0 - b.x0)
    for (let i = 1; i < row.length; i++) gaps.push(Math.max(0, row[i].x0 - row[i - 1].x1))
  }
  // in sentences and words, very wide gaps are word spaces; the alphabet task has no words, so every gap counts
  const wordGap = Math.max(16, 0.7 * median(letters.map((g) => g.h)))
  const letterGaps = hasWords ? gaps.filter((g) => g < wordGap) : gaps
  const useGaps = letterGaps.length >= 5 ? letterGaps : gaps

  return {
    ...base,
    glyphs: letters.length,
    offLinePct: pts.length ? Math.round((pts.filter((p) => p.off).length / pts.length) * 100) : 0,
    baselinePct: letters.length >= 3 ? pct(letters.filter((g) => g.onBaseline).length) : null,
    floating: letters.filter((g) => g.floating).length,
    sunk: letters.filter((g) => g.sunk).length,
    heightPct: letters.length >= 3 ? pct(letters.filter((g) => g.rightHeight).length) : null,
    spacingVariationPct: useGaps.length >= 5 ? Math.round((sd(useGaps) / (mean(useGaps) || 1)) * 100) : null,
    rowsUsed: new Set(all.map((g) => g.row)).size,
    reachedEdge: all.some((g) => g.x1 > w - 16),
  }
}
