export interface Pt {
  x: number
  y: number
  /** 0..1 (0.5 is reported by hardware without pressure support) */
  p: number
  tiltX: number
  tiltY: number
  /** ms, performance.now() timeline */
  t: number
  /** tracing task only: point is away from the guide line */
  off?: boolean
  side?: 'in' | 'out'
}
export interface Stroke {
  pts: Pt[]
  color: string
  /** pen thickness multiplier */
  wm: number
}

export type Level = 'good' | 'watch' | 'concern'
export type OverallLevel = 'Typical' | 'Some areas to watch' | 'Recommend specialist review'

export interface Metrics {
  strokeCount: number
  pointCount: number
  writingTimeSec: number
  inkTimeSec: number
  /** estimated number of written glyphs (clustered strokes) */
  lettersEstimate: number
  lettersPerMinute: number | null
  pauseCount: number
  longPauseCount: number
  longestPauseSec: number
  totalPauseSec: number
  avgPauseSec: number
  pressureSupported: boolean
  avgPressure: number
  pressureVariation: number
  avgTiltX: number
  avgTiltY: number
  inkLengthPx: number
  avgSpeedPxPerSec: number
  /** 0-100, higher = smoother, steadier lines (heuristic index) */
  steadiness: number
}

export interface SkillRating {
  level: Level
  explanation: string
}
export interface AiAssessment {
  legibility: SkillRating
  letterFormation: SkillRating
  sizeConsistency: SkillRating
  stayingOnLine: SkillRating
  spacing: SkillRating
  letterReversals: SkillRating
  spelling: SkillRating
  overall: { level: OverallLevel; summary: string }
  tips: { title: string; detail: string }[]
  sampleNotes?: Record<string, string>
}

export interface ChildInfo {
  firstName: string
  age: number
  hand: 'left' | 'right'
  consent: boolean
}

export interface TraceResult {
  /** % of pen points that stayed on the line */
  acc: number
  /** % of the outline that was covered */
  cov: number
}

export interface TaskResult {
  taskId: string
  blob: Blob
  url: string
  metrics: Metrics
  /** kept in memory only (never stored or sent): used for the highlight boxes */
  strokes: Stroke[]
  width: number
  height: number
  trace?: TraceResult
}
