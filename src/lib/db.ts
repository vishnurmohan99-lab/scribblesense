import { supabase } from './supabase'
import type { AiAssessment, ChildInfo, Metrics } from '../types'
import type { AggregateMetrics } from './metrics'

const BUCKET = 'task-images'

export interface ChildRow {
  id: string
  first_name: string
  age: number
  writing_hand: 'left' | 'right'
  created_at: string
}

function db() {
  if (!supabase) throw new Error('Supabase is not configured')
  return supabase
}

export async function listChildren(): Promise<ChildRow[]> {
  const { data, error } = await db().from('children').select('id, first_name, age, writing_hand, created_at').order('created_at', { ascending: false })
  if (error) throw error
  return data as ChildRow[]
}

export interface SaveInput {
  child: ChildInfo
  childId: string | null
  durationSec: number
  model: string
  ai: AiAssessment
  aggregate: AggregateMetrics
  tasks: { taskId: string; blob: Blob; metrics: Metrics; trace?: { acc: number; cov: number }; stats?: unknown }[]
}

export async function saveAssessment(input: SaveInput): Promise<{ childId: string; assessmentId: string }> {
  const sb = db()
  const { data: u, error: uErr } = await sb.auth.getUser()
  if (uErr || !u.user) throw new Error('Please sign in again')
  const uid = u.user.id

  let childId = input.childId
  if (!childId) {
    const { data, error } = await sb
      .from('children')
      .insert({
        first_name: input.child.firstName.trim(),
        age: input.child.age,
        writing_hand: input.child.hand,
        consent_given_at: new Date().toISOString(),
      })
      .select('id')
      .single()
    if (error) throw error
    childId = data.id as string
  }

  const { data: a, error: aErr } = await sb
    .from('assessments')
    .insert({ child_id: childId, duration_seconds: Math.round(input.durationSec), overall_level: input.ai.overall.level, aggregate_metrics: input.aggregate })
    .select('id')
    .single()
  if (aErr) throw aErr
  const assessmentId = a.id as string

  const uploaded: string[] = []
  try {
    const rows = []
    for (const t of input.tasks) {
      const path = `${uid}/${assessmentId}/${t.taskId}.png`
      const { error } = await sb.storage.from(BUCKET).upload(path, t.blob, { contentType: 'image/png' })
      if (error) throw error
      uploaded.push(path)
      rows.push({ assessment_id: assessmentId, task_id: t.taskId, image_path: path, metrics: { ...t.metrics, ...(t.trace ? { trace: t.trace } : {}), ...(t.stats ? { measured: t.stats } : {}) } })
    }
    const { error: sErr } = await sb.from('task_samples').insert(rows)
    if (sErr) throw sErr
    const { error: rErr } = await sb.from('ai_results').insert({ assessment_id: assessmentId, model: input.model, result: input.ai })
    if (rErr) throw rErr
  } catch (e) {
    // roll back so we never keep a half-saved assessment
    if (uploaded.length) await sb.storage.from(BUCKET).remove(uploaded)
    await sb.from('assessments').delete().eq('id', assessmentId)
    throw e
  }
  return { childId, assessmentId }
}

/** Deletes the child, every assessment, result and stored image (UK GDPR erasure). */
export async function deleteChildData(childId: string): Promise<void> {
  const sb = db()
  const { data: as, error: aErr } = await sb.from('assessments').select('id').eq('child_id', childId)
  if (aErr) throw aErr
  const ids = (as ?? []).map((a) => a.id as string)
  if (ids.length) {
    const { data: samples, error } = await sb.from('task_samples').select('image_path').in('assessment_id', ids)
    if (error) throw error
    const paths = (samples ?? []).map((s) => s.image_path as string | null).filter((p): p is string => !!p)
    if (paths.length) {
      const { error: rErr } = await sb.storage.from(BUCKET).remove(paths)
      if (rErr) throw rErr
    }
  }
  const { error } = await sb.from('children').delete().eq('id', childId) // cascades to the rest
  if (error) throw error
}
