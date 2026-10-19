import type { Stroke } from '../types'

/**
 * Geometry of the writing page. Every row is a 136px slot holding a 112px white card with four guide lines
 * (offsets from the top of the card): top line 12, dashed middle line 42, baseline 72, bottom line 100.
 */
export const ROW_TOP = 6
export const ROW_H = 136
export const LINE_TOP = 12
export const LINE_MID = 42
export const LINE_BASE = 72
export const LINE_BOTTOM = 100

/** How close (px) a letter edge must be to a guide line to count as "on" it. */
const TOL = 10

export interface Glyph {
  row: number
  x0: number
  x1: number
  y0: number
  y1: number
  w: number
  h: number
  /** top and bottom relative to the top of the row's card */
  top: number
  bottom: number
  /** bottom of the letter sits on the baseline (or a descender reaches the bottom line) */
  onBaseline: boolean
  /** the whole letter sits clearly above the baseline */
  floating: boolean
  /** the letter sits clearly below the baseline (not a normal descender) */
  sunk: boolean
  /** the top of the letter reaches the middle line (small letters) or the top line (tall letters, capitals) */
  rightHeight: boolean
}

const rowOf = (y: number) => Math.max(0, Math.min(4, Math.floor((y - ROW_TOP) / ROW_H)))

/**
 * Group strokes into letters ("glyphs"): strokes in the same row whose horizontal extents touch or overlap
 * belong to the same letter (so the dot of an i or the bar of a t joins its letter).
 */
export function segmentGlyphs(strokes: Stroke[]): Glyph[] {
  type Box = { x0: number; x1: number; y0: number; y1: number; row: number }
  const boxes: Box[] = strokes
    .filter((s) => s.pts.length)
    .map((s) => {
      const xs = s.pts.map((p) => p.x)
      const ys = s.pts.map((p) => p.y)
      const y0 = Math.min(...ys), y1 = Math.max(...ys)
      return { x0: Math.min(...xs), x1: Math.max(...xs), y0, y1, row: rowOf((y0 + y1) / 2) }
    })
  const out: Glyph[] = []
  for (let r = 0; r < 5; r++) {
    const row = boxes.filter((b) => b.row === r).sort((a, b) => a.x0 - b.x0)
    const merged: Box[] = []
    for (const b of row) {
      const last = merged[merged.length - 1]
      if (last && b.x0 <= last.x1 + 2) {
        merged[merged.length - 1] = { row: r, x0: Math.min(last.x0, b.x0), x1: Math.max(last.x1, b.x1), y0: Math.min(last.y0, b.y0), y1: Math.max(last.y1, b.y1) }
      } else merged.push({ ...b })
    }
    for (const b of merged) out.push(classify(b))
  }
  return out
}

function classify(b: { x0: number; x1: number; y0: number; y1: number; row: number }): Glyph {
  const cardTop = ROW_TOP + b.row * ROW_H
  const top = b.y0 - cardTop
  const bottom = b.y1 - cardTop
  const descender = Math.abs(bottom - LINE_BOTTOM) <= TOL + 2 && top < LINE_BASE - TOL
  const onBaseline = Math.abs(bottom - LINE_BASE) <= TOL || descender
  const floating = !onBaseline && bottom < LINE_BASE - TOL
  return {
    row: b.row, x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, w: b.x1 - b.x0, h: b.y1 - b.y0, top, bottom,
    onBaseline,
    floating,
    sunk: !onBaseline && !floating,
    rightHeight: Math.abs(top - LINE_MID) <= TOL || Math.abs(top - LINE_TOP) <= TOL,
  }
}

/** Ignore dots, commas and stray marks when judging letters. */
export const isLetterSized = (g: Glyph) => g.w + g.h > 16

export const median = (a: number[]) => {
  const s = a.slice().sort((x, y) => x - y)
  return s.length ? s[Math.floor(s.length / 2)] : 0
}
export const mean = (a: number[]) => (a.length ? a.reduce((p, c) => p + c, 0) / a.length : 0)
export const sd = (a: number[]) => {
  if (a.length < 2) return 0
  const m = mean(a)
  return Math.sqrt(mean(a.map((v) => (v - m) ** 2)))
}
