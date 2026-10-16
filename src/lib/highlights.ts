import type { Stroke } from '../types'

export interface Box { x: number; y: number; w: number; h: number; c: string; s: 0 | 1 }

export const RED = '#D6493F'
export const AMBER = '#D9A441'
export const ROW_H = 136
export const ROW_TOP = 6

const med = (a: number[]) => {
  const s = a.slice().sort((x, y) => x - y)
  return s.length ? s[Math.floor(s.length / 2)] : 0
}

/** Boxes (in % of the sample image) around oversized (red) or off-the-baseline (amber) strokes. */
export function highlights(strokes: Stroke[], w: number, h: number): Box[] {
  const bs = strokes
    .filter((s) => s.pts.length)
    .map((s) => {
      const xs = s.pts.map((p) => p.x)
      const ys = s.pts.map((p) => p.y)
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
      const row = Math.max(0, Math.min(4, Math.floor(((y0 + y1) / 2 - ROW_TOP) / ROW_H)))
      return { x0, x1, y0, y1, w: x1 - x0, h: y1 - y0, base: ROW_TOP + row * ROW_H + 104 }
    })
  const big = bs.filter((b) => b.w + b.h > 12)
  const mh = med(big.map((b) => b.h))
  const mo = med(big.map((b) => b.base - b.y1))
  const out: Box[] = []
  for (const b of big) {
    const box = { x: (b.x0 / w) * 100, y: (b.y0 / h) * 100, w: (Math.max(b.w, 14) / w) * 100, h: (Math.max(b.h, 14) / h) * 100 }
    if (mh && b.h > mh * 2) out.push({ ...box, c: RED, s: 1 })
    else if (Math.abs(b.base - b.y1 - mo) > 28 && b.h < mh * 1.6) out.push({ ...box, c: AMBER, s: 0 })
  }
  return out.slice(0, 4)
}

export function caption(taskId: string, boxes: Box[], trace?: { acc: number; cov: number }, shape?: string): string {
  if (taskId === 'tracing' && trace)
    return `Traced ${Math.round(trace.cov)}% of the ${shape}, ${Math.round(trace.acc)}% on the line`
  if (!boxes.length) return 'No spots flagged'
  return `${boxes.length} spot${boxes.length > 1 ? 's' : ''} to check (${boxes.some((b) => b.s) ? 'red: oversized' : 'amber: off the line'})`
}
