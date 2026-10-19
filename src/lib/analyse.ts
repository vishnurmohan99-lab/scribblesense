import { supabase } from './supabase'
import { blobToBase64 } from './image'
import { validateAssessment } from './validate'
import { demoResult } from './demo'
import type { TaskDef } from './tasks'
import type { AggregateMetrics } from './metrics'
import type { AiAssessment, ChildInfo, TaskResult } from '../types'

export interface AnalysisOutcome {
  result: AiAssessment
  model: string
}

export const SLOW_ERROR =
  'The AI is taking too long (free AI models are often busy). You can try again, or look at the pen measurements now.'
export const FRIENDLY_ERROR =
  "We couldn't get the results just now. Please check the internet connection and try again. Nothing has been lost."

/**
 * One request with ALL task images and metrics. The child's name is never included.
 */
export async function analyse(
  child: ChildInfo,
  tasksDef: TaskDef[],
  results: TaskResult[],
  agg: AggregateMetrics,
  demo: boolean,
): Promise<AnalysisOutcome> {
  if (demo || !supabase) {
    await new Promise((r) => setTimeout(r, 1500))
    return { result: demoResult(tasksDef), model: 'demo' }
  }

  const tasks = []
  for (const r of results) {
    const def = tasksDef.find((t) => t.id === r.taskId)!
    tasks.push({
      taskId: r.taskId,
      label: def.label,
      instruction: def.aiInstruction,
      image: await blobToBase64(r.blob),
      metrics: { ...r.metrics, measured: r.stats, ...(r.trace ? { traceOnLinePct: Math.round(r.trace.acc), traceCoveredPct: Math.round(r.trace.cov) } : {}) },
    })
  }
  const body = { age: child.age, hand: child.hand, tasks, aggregate: agg }

  // never wait forever: the function itself stops after about two minutes
  const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error(SLOW_ERROR)), 135_000))
  const { data, error } = await Promise.race([supabase.functions.invoke('analyse', { body }), timeout])
  if (error || !data) throw new Error(FRIENDLY_ERROR)
  const valid = validateAssessment((data as { result?: unknown }).result)
  if (!valid) throw new Error(FRIENDLY_ERROR)
  return { result: valid, model: String((data as { model?: string }).model ?? 'unknown') }
}
