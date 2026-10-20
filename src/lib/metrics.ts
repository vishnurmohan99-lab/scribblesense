import type { Metrics, Stroke } from '../types'

/** A gap with no pen movement of at least this long counts as a pause. */
export const PAUSE_MS = 2000
export const LONG_PAUSE_MS = 5000

const r = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d
const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0)
const sd = (a: number[]) => {
  if (a.length < 2) return 0
  const m = mean(a)
  return Math.sqrt(mean(a.map((v) => (v - m) ** 2)))
}

const SPACING = 3 // px between resampled points

/** Resample a stroke to even spacing so the measure does not depend on how fast the pen moved. */
function resample(pts: { x: number; y: number }[], spacing = SPACING): { x: number; y: number }[] {
  const out = [{ x: pts[0].x, y: pts[0].y }]
  let carry = 0
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]
    const d = Math.hypot(b.x - a.x, b.y - a.y)
    if (!d) continue
    let pos = spacing - carry
    while (pos <= d) {
      const t = pos / d
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
      pos += spacing
    }
    carry = d - (pos - spacing)
  }
  return out
}

/**
 * Smoothness 0-100 from hand tremor. Tremor shows up as small sideways wobble everywhere along a
 * stroke, while corners and curves are sparse, so we use the MEDIAN second difference of the
 * resampled path (corners barely move a median). Large zig-zags can slip past that (the 3px samples
 * fall on straight runs), so we also count how often the pen turns left-then-right per 100px: smooth
 * letters and curves turn one way at a time, a shaky hand keeps flipping. The lower score wins.
 * Heuristic for screening, not a clinical measure.
 */
export function steadinessOf(strokes: Stroke[]): number {
  const d2: number[] = []
  let flips = 0
  let length = 0
  for (const s of strokes) {
    if (s.pts.length < 5) continue
    const r = resample(s.pts)
    for (let i = 1; i < r.length - 1; i++) d2.push(Math.hypot(r[i + 1].x - 2 * r[i].x + r[i - 1].x, r[i + 1].y - 2 * r[i].y + r[i - 1].y))
    // 6px steps so pixel-snapped mouse or finger input does not look shaky
    const c = resample(s.pts, 6)
    length += c.length * 6
    let last = 0
    for (let i = 1; i < c.length - 1; i++) {
      let th = Math.atan2(c[i + 1].y - c[i].y, c[i + 1].x - c[i].x) - Math.atan2(c[i].y - c[i - 1].y, c[i].x - c[i - 1].x)
      while (th > Math.PI) th -= 2 * Math.PI
      while (th < -Math.PI) th += 2 * Math.PI
      if (Math.abs(th) < 0.3) continue
      const sign = Math.sign(th)
      if (last && sign !== last) flips++
      last = sign
    }
  }
  if (d2.length < 12) return 100
  d2.sort((a, b) => a - b)
  const wobble = d2[Math.floor(d2.length / 2)]
  const byWobble = 100 - 35 * Math.max(0, wobble - 0.6)
  const byFlips = 100 - 6 * Math.max(0, (flips * 100) / Math.max(1, length) - 1)
  return Math.round(Math.max(0, Math.min(100, byWobble, byFlips)))
}

export function emptyMetrics(): Metrics {
  return {
    strokeCount: 0, pointCount: 0, writingTimeSec: 0, inkTimeSec: 0, lettersEstimate: 0,
    lettersPerMinute: null, pauseCount: 0, longPauseCount: 0, longestPauseSec: 0,
    totalPauseSec: 0, avgPauseSec: 0, pressureSupported: false, avgPressure: 0,
    pressureVariation: 0, avgTiltX: 0, avgTiltY: 0, inkLengthPx: 0, avgSpeedPxPerSec: 0,
    steadiness: 0,
  }
}

/** Group strokes into glyphs: a stroke joins the current glyph if it overlaps it horizontally. */
function estimateGlyphs(strokes: Stroke[]): number {
  let glyphs = 0
  let minX = 0
  let maxX = 0
  for (const s of strokes) {
    if (!s.pts.length) continue
    const xs = s.pts.map((p) => p.x)
    const sMin = Math.min(...xs)
    const sMax = Math.max(...xs)
    const overlaps = glyphs > 0 && sMin <= maxX + 3 && sMax >= minX - 3
    if (overlaps) {
      minX = Math.min(minX, sMin)
      maxX = Math.max(maxX, sMax)
    } else {
      glyphs += 1
      minX = sMin
      maxX = sMax
    }
  }
  return glyphs
}

export function computeMetrics(strokes: Stroke[], countsLetters: boolean): Metrics {
  const valid = strokes.filter((s) => s.pts.length > 0)
  if (!valid.length) return emptyMetrics()
  const pts = valid.flatMap((s) => s.pts)

  const start = valid[0].pts[0].t
  const end = valid[valid.length - 1].pts[valid[valid.length - 1].pts.length - 1].t
  const writingMs = Math.max(0, end - start)

  // Pauses: gaps inside strokes (pen down but still) and between strokes (pen lifted).
  const gaps: number[] = []
  let inkMs = 0
  valid.forEach((s, i) => {
    inkMs += s.pts[s.pts.length - 1].t - s.pts[0].t
    for (let k = 1; k < s.pts.length; k++) gaps.push(s.pts[k].t - s.pts[k - 1].t)
    if (i > 0) gaps.push(s.pts[0].t - valid[i - 1].pts[valid[i - 1].pts.length - 1].t)
  })
  const pauses = gaps.filter((g) => g >= PAUSE_MS)
  const longPauses = pauses.filter((g) => g >= LONG_PAUSE_MS)

  // Pressure
  const pressures = pts.map((p) => p.p).filter((p) => p > 0)
  const pMin = pressures.length ? Math.min(...pressures) : 0
  const pMax = pressures.length ? Math.max(...pressures) : 0
  const pressureSupported = pMax - pMin > 0.02
  const avgP = mean(pressures)

  // Length and speed
  let length = 0
  for (const s of valid) {
    for (let k = 1; k < s.pts.length; k++) length += Math.hypot(s.pts[k].x - s.pts[k - 1].x, s.pts[k].y - s.pts[k - 1].y)
  }
  const steadiness = steadinessOf(valid)

  const glyphs = estimateGlyphs(valid)
  const minutes = writingMs / 60000

  return {
    strokeCount: valid.length,
    pointCount: pts.length,
    writingTimeSec: r(writingMs / 1000, 1),
    inkTimeSec: r(inkMs / 1000, 1),
    lettersEstimate: glyphs,
    lettersPerMinute: countsLetters && minutes > 0.05 ? r(glyphs / minutes, 1) : null,
    pauseCount: pauses.length,
    longPauseCount: longPauses.length,
    longestPauseSec: r(Math.max(0, ...gaps) / 1000, 1),
    totalPauseSec: r(pauses.reduce((a, b) => a + b, 0) / 1000, 1),
    avgPauseSec: r(mean(pauses) / 1000, 1),
    pressureSupported,
    avgPressure: r(avgP, 3),
    pressureVariation: r(avgP ? sd(pressures) / avgP : 0, 3),
    avgTiltX: r(mean(pts.map((p) => Math.abs(p.tiltX))), 1),
    avgTiltY: r(mean(pts.map((p) => Math.abs(p.tiltY))), 1),
    inkLengthPx: Math.round(length),
    avgSpeedPxPerSec: Math.round(inkMs > 0 ? length / (inkMs / 1000) : 0),
    steadiness,
  }
}

/** Whole-test summary used on the results screen and sent (with per-task metrics) to the AI. */
export interface AggregateMetrics {
  writingTimeSec: number
  lettersPerMinute: number | null
  pauseCount: number
  longPauseCount: number
  longestPauseSec: number
  pressureSupported: boolean
  avgPressure: number
  pressureVariation: number
  steadiness: number
}

export function aggregate(items: { metrics: Metrics; countsLetters: boolean }[]): AggregateMetrics {
  const used = items.filter((i) => i.metrics.strokeCount > 0)
  const pts = used.reduce((s, i) => s + i.metrics.pointCount, 0) || 1
  const wsum = (f: (m: Metrics) => number) => used.reduce((s, i) => s + f(i.metrics) * i.metrics.pointCount, 0) / pts
  const letterItems = used.filter((i) => i.countsLetters)
  const letters = letterItems.reduce((s, i) => s + i.metrics.lettersEstimate, 0)
  const letterMin = letterItems.reduce((s, i) => s + i.metrics.writingTimeSec, 0) / 60
  return {
    writingTimeSec: r(used.reduce((s, i) => s + i.metrics.writingTimeSec, 0), 1),
    lettersPerMinute: letterMin > 0.05 ? r(letters / letterMin, 1) : null,
    // pauses only count in free writing tasks: dictation includes waiting for the next word
    pauseCount: letterItems.reduce((s, i) => s + i.metrics.pauseCount, 0),
    longPauseCount: letterItems.reduce((s, i) => s + i.metrics.longPauseCount, 0),
    longestPauseSec: Math.max(0, ...letterItems.map((i) => i.metrics.longestPauseSec)),
    pressureSupported: used.some((i) => i.metrics.pressureSupported),
    avgPressure: r(wsum((m) => m.avgPressure), 3),
    pressureVariation: r(wsum((m) => m.pressureVariation), 3),
    steadiness: Math.round(wsum((m) => m.steadiness)),
  }
}
