import { useCallback, useEffect, useRef, useState } from 'react'
import { Stage } from './components/Stage'
import { AuthScreen } from './screens/Auth'
import { SetupScreen } from './screens/Setup'
import { WelcomeScreen } from './screens/Welcome'
import { TaskScreen } from './screens/Task'
import { FinishScreen } from './screens/Finish'
import { ResultsScreen } from './screens/Results'
import { supabase, demoForced } from './lib/supabase'
import { analyse, FRIENDLY_ERROR, type AnalysisOutcome } from './lib/analyse'
import { aggregate, emptyMetrics } from './lib/metrics'
import { deleteChildData, saveAssessment, type ChildRow } from './lib/db'
import { TASKS } from './lib/tasks'
import { stopSpeaking } from './lib/speech'
import type { ChildInfo, TaskResult } from './types'

type Phase = 'setup' | 'welcome' | 'warmup' | 'task' | 'finish' | 'results'
type AStatus = 'running' | 'done' | 'error'

const NEW_CHILD: ChildInfo = { firstName: '', age: 8, hand: 'right', consent: false }

export default function App() {
  const [demo, setDemo] = useState(demoForced)
  const [session, setSession] = useState<boolean | null>(demoForced ? true : null)
  const [child, setChild] = useState<ChildInfo>(NEW_CHILD)
  const [childId, setChildId] = useState<string | null>(null)
  const [allowAny, setAllowAny] = useState(false)
  const [phase, setPhase] = useState<Phase>('setup')
  const [taskIdx, setTaskIdx] = useState(0)
  const [results, setResults] = useState<TaskResult[]>([])
  const [startedAt, setStartedAt] = useState(0)
  const [durationSec, setDurationSec] = useState(0)
  const [aStatus, setAStatus] = useState<AStatus>('running')
  const [aError, setAError] = useState('')
  const [outcome, setOutcome] = useState<AnalysisOutcome | null>(null)
  const [saved, setSaved] = useState(false)
  const runId = useRef(0)

  // adult login
  useEffect(() => {
    if (!supabase || demoForced) return
    supabase.auth.getSession().then(({ data }) => setSession(!!data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(!!s))
    return () => data.subscription.unsubscribe()
  }, [])

  const resetTest = useCallback(() => {
    results.forEach((r) => r.url && URL.revokeObjectURL(r.url))
    setResults([]); setOutcome(null); setSaved(false); setTaskIdx(0); setAStatus('running'); setAError('')
    stopSpeaking()
  }, [results])

  const agg = aggregate(results.map((r) => ({ metrics: r.metrics ?? emptyMetrics(), countsLetters: TASKS.find((t) => t.id === r.taskId)!.countsLetters })))

  const runAnalysis = useCallback(async (res: TaskResult[]) => {
    const id = ++runId.current
    setAStatus('running'); setAError('')
    const a = aggregate(res.map((r) => ({ metrics: r.metrics ?? emptyMetrics(), countsLetters: TASKS.find((t) => t.id === r.taskId)!.countsLetters })))
    try {
      const out = await analyse(child, res, a, demo)
      if (id !== runId.current) return
      setOutcome(out); setAStatus('done')
    } catch (e) {
      if (id !== runId.current) return
      setAError(e instanceof Error ? e.message : FRIENDLY_ERROR); setAStatus('error')
    }
  }, [child, demo])

  function onTaskDone(r: TaskResult | null) {
    stopSpeaking()
    if (phase === 'warmup') { setPhase('task'); setTaskIdx(0); return }
    const next = [...results, r!]
    setResults(next)
    if (taskIdx + 1 < TASKS.length) setTaskIdx(taskIdx + 1)
    else {
      setDurationSec((Date.now() - startedAt) / 1000)
      setPhase('finish')
      void runAnalysis(next)
    }
  }

  function leave() {
    resetTest(); setPhase('setup')
  }

  async function signOut() {
    resetTest(); setPhase('setup'); setChild(NEW_CHILD); setChildId(null)
    if (demo && !demoForced) { setDemo(false); setSession(false); return }
    if (supabase) await supabase.auth.signOut()
  }

  function useSaved(row: ChildRow) {
    setChild({ firstName: row.first_name, age: row.age, hand: row.writing_hand, consent: true })
    setChildId(row.id)
  }

  let body
  if (session === null) body = <div className="flex h-full items-center justify-center text-3xl text-muted">Loading…</div>
  else if (!session) body = <AuthScreen onDemo={() => { setDemo(true); setSession(true) }} />
  else if (phase === 'setup')
    body = (
      <SetupScreen
        child={child}
        setChild={(c) => { setChild(c); if (c.firstName !== child.firstName || c.age !== child.age || c.hand !== child.hand) setChildId(null) }}
        demo={demo} allowAny={allowAny} setAllowAny={setAllowAny}
        onStart={() => { resetTest(); setPhase('welcome') }}
        onUseSaved={useSaved} onSignOut={signOut}
      />
    )
  else if (phase === 'welcome') body = <WelcomeScreen name={child.firstName.trim()} onStart={() => { setStartedAt(Date.now()); setPhase('warmup') }} />
  else if (phase === 'warmup') body = <TaskScreen key="warm" def={null} index={0} allowAnyPointer={allowAny} onComplete={onTaskDone} onExit={leave} />
  else if (phase === 'task') body = <TaskScreen key={TASKS[taskIdx].id} def={TASKS[taskIdx]} index={taskIdx + 1} allowAnyPointer={allowAny} onComplete={onTaskDone} onExit={leave} />
  else if (phase === 'finish')
    body = <FinishScreen name={child.firstName} status={aStatus} error={aError} onView={() => setPhase('results')} onRetry={() => runAnalysis(results)} />
  else if (outcome)
    body = (
      <ResultsScreen
        child={child} ai={outcome.result} results={results} agg={agg} durationSec={durationSec}
        demo={demo} saved={saved} canSave={!demo}
        onSave={async () => {
          const r = await saveAssessment({ child, childId, durationSec, model: outcome.model, ai: outcome.result, aggregate: agg, tasks: results })
          setChildId(r.childId); setSaved(true)
        }}
        onDeleteData={async () => {
          if (childId) await deleteChildData(childId)
          setChildId(null); setChild(NEW_CHILD); resetTest(); setPhase('setup')
        }}
        onRetake={() => { resetTest(); setStartedAt(Date.now()); setPhase('warmup') }}
      />
    )

  return <Stage>{body}</Stage>
}
