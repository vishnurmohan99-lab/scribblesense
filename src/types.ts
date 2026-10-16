export interface Pt {
  x: number
  y: number
  /** 0..1 (0.5 is reported by hardware without pressure support) */
  p: number
  tiltX: number
  tiltY: number
  /** ms, performance.now() timeline */
  t: number
}
export interface Stroke {
  pts: Pt[]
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

export interface TaskResult {
  taskId: string
  skipped: boolean
  blob: Blob | null
  url: string | null
  metrics: Metrics | null
}
