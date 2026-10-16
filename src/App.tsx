import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Stage } from './components/Stage'
import { AuthScreen } from './screens/Auth'
import { SetupScreen } from './screens/Setup'
import { HomeScreen } from './screens/Home'
import { DrawScreen } from './screens/Draw'
import { FinishScreen } from './screens/Finish'
import { ResultsScreen } from './screens/Results'
import { supabase, demoForced } from './lib/supabase'
import { analyse, FRIENDLY_ERROR, type AnalysisOutcome } from './lib/analyse'
import { aggregate } from './lib/metrics'
import { deleteChildData, saveAssessment, type ChildRow } from './lib/db'
import { buildTasks } from './lib/tasks'
import { stopSpeaking } from './lib/speech'
import type { ChildInfo, TaskResult } from './types'

type Phase = 'setup' | 'home' | 'warm' | 'task' | 'finish' | 'results'
type AStatus = 'running' | 'done' | 'error'

const NEW_CHILD: ChildInfo = { firstName: '', age: 8, hand: 'right', consent: false }
/** fewer strokes than this is too little writing to judge (as in the design prototype) */
const MIN_STROKES = 8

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

  const tasks = useMemo(() => buildTasks(child.age), [child.age])

  // adult login
  useEffect(() => {
    if (!supabase || demoForced) return
    supabase.auth.getSession().then(({ data }) => setSession(!!data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(!!s))
    return () => data.subscription.unsubscribe()
  }, [])

  const resetTest = useCallback(() => {
    results.forEach((r) => URL.revokeObjectURL(r.url))
    setResults([]); setOutcome(null); setSaved(false); setTaskIdx(0); setAStatus('running'); setAError('')
    runId.current++
    stopSpeaking()
  }, [results])

  const agg = useMemo(
    () => aggregate(results.map((r) => ({ metrics: r.metrics, countsLetters: tasks.find((t) => t.id === r.taskId)!.countsLetters }))),
    [results, tasks],
  )
  const strokeCount = results.reduce((n, r) => n + r.metrics.strokeCount, 0)
  const enough = strokeCount >= MIN_STROKES

  const runAnalysis = useCallback(async (res: TaskResult[], ag: ReturnType<typeof aggregate>) => {
    const id = ++runId.current
    setAStatus('running'); setAError('')
    if (res.reduce((n, r) => n + r.metrics.strokeCount, 0) < MIN_STROKES) {
      setOutcome(null); setAStatus('done')
      return
    }
    try {
      const out = await analyse(child, tasks, res, ag, demo)
      if (id !== runId.current) return
      setOutcome(out); setAStatus('done')
    } catch (e) {
      if (id !== runId.current) return
      setAError(e instanceof Error ? e.message : FRIENDLY_ERROR); setAStatus('error')
    }
  }, [child, tasks, demo])

  function onDrawDone(r: TaskResult | null) {
    stopSpeaking()
    if (phase === 'warm') { setPhase('task'); setTaskIdx(0); return }
    const next = [...results, r!]
    setResults(next)
    if (taskIdx + 1 < tasks.length) setTaskIdx(taskIdx + 1)
    else {
      setDurationSec((Date.now() - startedAt) / 1000)
      setPhase('finish')
      const ag = aggregate(next.map((x) => ({ metrics: x.metrics, countsLetters: tasks.find((t) => t.id === x.taskId)!.countsLetters })))
      void runAnalysis(next, ag)
    }
  }

  function toSetup() { resetTest(); setPhase('setup') }

  async function signOut() {
    resetTest(); setPhase('setup'); setChild(NEW_CHILD); setChildId(null)
    if (demo && !demoForced) { setDemo(false); setSession(false); return }
    if (supabase) await supabase.auth.signOut()
  }

  function useSaved(row: ChildRow) {
    setChild({ firstName: row.first_name, age: row.age, hand: row.writing_hand, consent: true })
    setChildId(row.id)
  }

  const adult = !session || phase === 'setup' || phase === 'results'
  let body
  if (session === null) body = <div className="flex h-full items-center justify-center text-3xl text-muted">Loading…</div>
  else if (!session) body = <AuthScreen onDemo={() => { setDemo(true); setSession(true) }} />
  else if (phase === 'setup')
    body = (
      <SetupScreen
        child={child}
        setChild={(c) => { setChild(c); if (c.firstName !== child.firstName || c.age !== child.age || c.hand !== child.hand) setChildId(null) }}
        demo={demo} allowAny={allowAny} setAllowAny={setAllowAny}
        onStart={() => { resetTest(); setPhase('home') }}
        onUseSaved={useSaved} onSignOut={signOut}
      />
    )
  else if (phase === 'home') body = <HomeScreen onStart={() => { setStartedAt(Date.now()); setPhase('warm') }} />
  else if (phase === 'warm') body = <DrawScreen key="warm" def={null} index={0} allowAnyPointer={allowAny} onComplete={onDrawDone} onExit={toSetup} />
  else if (phase === 'task') body = <DrawScreen key={tasks[taskIdx].key} def={tasks[taskIdx]} index={taskIdx + 1} allowAnyPointer={allowAny} onComplete={onDrawDone} onExit={toSetup} />
  else if (phase === 'finish')
    body = <FinishScreen name={child.firstName.trim()} status={aStatus} error={aError} onView={() => setPhase('results')} onRetry={() => runAnalysis(results, agg)} />
  else
    body = (
      <ResultsScreen
        child={child} ai={outcome?.result ?? null} tasks={tasks} results={results} agg={agg} durationSec={durationSec}
        demo={demo} saved={saved} canSave={!demo && enough && !!outcome}
        onSave={async () => {
          if (!outcome) return
          const r = await saveAssessment({
            child, childId, durationSec, model: outcome.model, ai: outcome.result, aggregate: agg,
            tasks: results.map((x) => ({ taskId: x.taskId, blob: x.blob, metrics: x.metrics, trace: x.trace, stats: x.stats })),
          })
          setChildId(r.childId); setSaved(true)
        }}
        onDeleteData={async () => {
          if (childId) await deleteChildData(childId)
          setChildId(null); setChild(NEW_CHILD); toSetup()
        }}
        onRetake={toSetup}
        aiMissing={enough && !outcome} aiStatus={aStatus} onRetryAi={() => runAnalysis(results, agg)}
      />
    )

  const screenKey = `${session}-${phase}-${taskIdx}`
  return <Stage mode={adult ? 'Grown-up' : 'Child'} onHome={phase === 'setup' || !session ? undefined : () => { if (phase === 'home') toSetup() }}><div key={screenKey} className="absolute inset-0 animate-screen-in">{body}</div></Stage>
}
