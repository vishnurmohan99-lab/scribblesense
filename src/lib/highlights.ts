import type { Stroke } from '../types'
import { isLetterSized, median, segmentGlyphs } from './glyphs'

export { ROW_H, ROW_TOP } from './glyphs'

export interface Box { x: number; y: number; w: number; h: number; c: string; s: 0 | 1 }

export const RED = '#D6493F'
export const AMBER = '#D9A441'

/** Boxes (in % of the sample image) around much-too-big letters (red) and letters off the baseline (amber). */
export function highlights(strokes: Stroke[], w: number, h: number): Box[] {
  const letters = segmentGlyphs(strokes).filter(isLetterSized)
  const mh = median(letters.map((g) => g.h))
  const out: Box[] = []
  for (const g of letters) {
    const box = { x: (g.x0 / w) * 100, y: (g.y0 / h) * 100, w: (Math.max(g.w, 14) / w) * 100, h: (Math.max(g.h, 14) / h) * 100 }
    if (mh && g.h > mh * 2) out.push({ ...box, c: RED, s: 1 })
    else if (g.floating || g.sunk) out.push({ ...box, c: AMBER, s: 0 })
  }
  // red first, then as many amber as fit
  return [...out.filter((b) => b.s), ...out.filter((b) => !b.s)].slice(0, 8)
}

export function caption(taskId: string, boxes: Box[], trace?: { acc: number; cov: number }, shape?: string): string {
  if (taskId === 'tracing' && trace)
    return `${Math.round(trace.cov)}% of the ${shape} completed, ${Math.round(trace.acc)}% within the guide line`
  if (!boxes.length) return 'No letter placement errors marked'
  const red = boxes.filter((b) => b.s).length
  const amber = boxes.length - red
  const parts = []
  if (amber) parts.push(`${amber} off the baseline (amber)`)
  if (red) parts.push(`${red} markedly oversized (red)`)
  return `Marked: ${parts.join(', ')}`
}
