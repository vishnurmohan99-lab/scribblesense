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
  /** 0-100, higher is better (good >= 75, watch 45-74, concern < 45) */
  score?: number
}
export type RiskLabel = 'Low concern' | 'Some concern' | 'Higher concern'
export interface Assessment {
  risk: RiskLabel
  /** short headline, e.g. "Professional evaluation recommended" */
  referral: string
  nextSteps: string
}
export interface TaskFinding {
  /** what was checked, e.g. missing, misshapen, flipped, shaky, alignment, overflow, spelling, structure, accuracy */
  kind: string
  level: Level
  text: string
}
export interface TaskReport {
  level: Level
  headline: string
  findings: TaskFinding[]
  /** copy task: what the AI read the child wrote */
  written?: string
  /** dictation task: each word as expected vs as written */
  words?: { expected: string; written: string; correct: boolean }[]
}

export interface AiAssessment {
  legibility: SkillRating
  letterFormation: SkillRating
  sizeConsistency: SkillRating
  stayingOnLine: SkillRating
  spacing: SkillRating
  letterReversals: SkillRating
  spelling: SkillRating
  overall: { level: OverallLevel; summary: string; score?: number }
  assessment?: Assessment
  tips: { title: string; detail: string }[]
  sampleNotes?: Record<string, string>
  /** per-task detail keyed by task id: letters, copy, dictation, tracing */
  taskReports?: Record<string, TaskReport>
}

export interface ChildInfo {
  firstName: string
  age: number
  hand: 'left' | 'right'
  consent: boolean
}

/** Measured from the stroke data (no AI). */
export interface TaskStats {
  glyphs: number
  /** % of pen points that left their writing row (lined tasks) or the line (tracing) */
  offLinePct: number
  /** typical distance of letters from the baseline, in px */
  baselineDriftPx: number | null
  /** spread of letter heights, % */
  sizeVariationPct: number | null
  /** unevenness of gaps between letters, % */
  spacingVariationPct: number | null
  /** 0-100 smoothness */
  steadiness: number
  shakiness: 'steady' | 'slightly shaky' | 'shaky'
  /** writing ran right to the edge of the page */
  reachedEdge: boolean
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
  stats: TaskStats
}
