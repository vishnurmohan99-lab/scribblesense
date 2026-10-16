import type { Metrics, Stroke, TaskStats } from '../types'
import { ROW_H, ROW_TOP } from './highlights'

const med = (a: number[]) => {
  const s = a.slice().sort((x, y) => x - y)
  return s.length ? s[Math.floor(s.length / 2)] : 0
}
const mean = (a: number[]) => (a.length ? a.reduce((p, c) => p + c, 0) / a.length : 0)
const sd = (a: number[]) => {
  if (a.length < 2) return 0
  const m = mean(a)
  return Math.sqrt(mean(a.map((v) => (v - m) ** 2)))
}

export function shakinessOf(steadiness: number): TaskStats['shakiness'] {
  return steadiness >= 85 ? 'steady' : steadiness >= 72 ? 'slightly shaky' : 'shaky'
}

/**
 * Task-level measures from the pen data. `lined` tasks (letters, copy, dictation) are checked against
 * the writing rows; the tracing task is checked against the guide line instead.
 */
export function computeTaskStats(strokes: Stroke[], w: number, metrics: Metrics, lined: boolean, offPctTrace?: number): TaskStats {
  const base = {
    glyphs: metrics.lettersEstimate,
    steadiness: metrics.steadiness,
    shakiness: shakinessOf(metrics.steadiness),
  }
  const pts = strokes.flatMap((s) => s.pts)
  if (!lined) {
    return { ...base, offLinePct: offPctTrace ?? 0, baselineDriftPx: null, sizeVariationPct: null, spacingVariationPct: null, reachedEdge: false }
  }
  const bbs = strokes
    .filter((s) => s.pts.length)
    .map((s) => {
      const xs = s.pts.map((p) => p.x)
      const ys = s.pts.map((p) => p.y)
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
      const row = Math.max(0, Math.min(4, Math.floor(((y0 + y1) / 2 - ROW_TOP) / ROW_H)))
      return { x0, x1, w: x1 - x0, h: y1 - y0, row, off: ROW_TOP + row * ROW_H + 72 - y1 }
    })
  const big = bbs.filter((b) => b.w + b.h > 12)
  const heights = big.map((b) => b.h)
  const offs = big.map((b) => b.off)
  const gaps: number[] = []
  for (let r = 0; r < 5; r++) {
    const row = bbs.filter((b) => b.row === r).sort((a, b) => a.x0 - b.x0)
    for (let i = 1; i < row.length; i++) gaps.push(Math.max(0, row[i].x0 - row[i - 1].x1))
  }
  const offCount = pts.filter((p) => p.off).length
  return {
    ...base,
    offLinePct: pts.length ? Math.round((offCount / pts.length) * 100) : 0,
    baselineDriftPx: big.length > 5 ? Math.round(med(offs.map((o) => Math.abs(o - med(offs))))) : null,
    sizeVariationPct: heights.length > 5 ? Math.round((sd(heights) / (mean(heights) || 1)) * 100) : null,
    spacingVariationPct: gaps.length > 7 ? Math.round((sd(gaps) / (mean(gaps) || 1)) * 100) : null,
    reachedEdge: bbs.some((b) => b.x1 > w - 16),
  }
}
