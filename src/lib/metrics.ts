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

  // Length, speed, steadiness
  let length = 0
  let devSum = 0
  let devN = 0
  let segSum = 0
  let segN = 0
  for (const s of valid) {
    for (let k = 1; k < s.pts.length; k++) {
      const d = Math.hypot(s.pts[k].x - s.pts[k - 1].x, s.pts[k].y - s.pts[k - 1].y)
      length += d
      segSum += d
      segN += 1
    }
    // deviation of each point from a 5-point moving average = jitter
    for (let k = 2; k < s.pts.length - 2; k++) {
      let ax = 0
      let ay = 0
      for (let j = -2; j <= 2; j++) {
        ax += s.pts[k + j].x
        ay += s.pts[k + j].y
      }
      devSum += Math.hypot(s.pts[k].x - ax / 5, s.pts[k].y - ay / 5)
      devN += 1
    }
  }
  const meanSeg = segN ? segSum / segN : 0
  const jitterNorm = devN && meanSeg ? devSum / devN / meanSeg : 0
  const steadiness = Math.round(100 / (1 + jitterNorm * 2))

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
    pauseCount: used.reduce((s, i) => s + i.metrics.pauseCount, 0),
    longPauseCount: used.reduce((s, i) => s + i.metrics.longPauseCount, 0),
    longestPauseSec: Math.max(0, ...used.map((i) => i.metrics.longestPauseSec)),
    pressureSupported: used.some((i) => i.metrics.pressureSupported),
    avgPressure: r(wsum((m) => m.avgPressure), 3),
    pressureVariation: r(wsum((m) => m.pressureVariation), 3),
    steadiness: Math.round(wsum((m) => m.steadiness)),
  }
}
