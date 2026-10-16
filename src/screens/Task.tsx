import { useEffect, useRef, useState } from 'react'
import { TopBar } from '../components/TopBar'
import { ToolRail } from '../components/ToolRail'
import { WritingCanvas, type CanvasHandle, type GuideKind } from '../components/WritingCanvas'
import { Modal, btnGhost, btnPrimary } from '../components/Modal'
import { Speaker } from '../components/Icons'
import { computeMetrics } from '../lib/metrics'
import { speak, stopSpeaking } from '../lib/speech'
import { TASKS, type TaskDef } from '../lib/tasks'
import type { Metrics, TaskResult } from '../types'

interface Props {
  /** null = warm-up */
  def: TaskDef | null
  index: number
  allowAnyPointer: boolean
  onComplete: (r: TaskResult | null) => void
  onExit: () => void
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

function ShapePreview() {
  const c = '#494268'
  return (
    <div className="flex items-center gap-6">
      <svg width="64" height="64" viewBox="0 0 64 64" fill="none" stroke={c} strokeWidth="5"><circle cx="32" cy="32" r="24" /></svg>
      <svg width="64" height="64" viewBox="0 0 64 64" fill="none" stroke={c} strokeWidth="5" strokeLinejoin="round"><rect x="9" y="9" width="46" height="46" /></svg>
      <svg width="64" height="64" viewBox="0 0 64 64" fill="none" stroke={c} strokeWidth="5" strokeLinejoin="round"><path d="M32 8 L58 54 H6 Z" /></svg>
      <svg width="64" height="64" viewBox="0 0 64 64" fill="none" stroke={c} strokeWidth="5" strokeLinecap="round"><path d="M32 8v48M8 32h48" /></svg>
    </div>
  )
}

export function TaskScreen({ def, index, allowAnyPointer, onComplete, onExit }: Props) {
  const warm = def === null
  const canvas = useRef<CanvasHandle>(null)
  const [ink, setInk] = useState(0)
  const [wordIdx, setWordIdx] = useState(0)
  const [secs, setSecs] = useState(def?.timerSec ?? 0)
  const [started, setStarted] = useState(false)
  const [timeUp, setTimeUp] = useState(false)
  const [confirm, setConfirm] = useState<'skip' | 'exit' | null>(null)
  const [busy, setBusy] = useState(false)

  const guide: GuideKind = warm ? 'warmup' : def.kind === 'shapes' ? 'shapes' : 'lines'
  const total = TASKS.length

  // read the instruction aloud when the task opens
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (warm) speak('Trace the lines and the circle.')
      else if (def.kind === 'dictation') speak(def.words![0])
      else speak(def.speakText)
    }, 450)
    return () => { window.clearTimeout(t); stopSpeaking() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // timer starts at the first pen stroke
  useEffect(() => {
    if (!def?.timerSec || !started || timeUp) return
    const id = window.setInterval(() => setSecs((s) => s - 1), 1000)
    return () => window.clearInterval(id)
  }, [def, started, timeUp])

  useEffect(() => {
    if (def?.timerSec && started && secs <= 0 && !timeUp) {
      setTimeUp(true)
      const t = window.setTimeout(() => finish(), 1500)
      return () => window.clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secs, started])

  async function finish() {
    if (busy || !canvas.current) return
    setBusy(true)
    if (warm) { onComplete(null); return }
    const strokes = canvas.current.getStrokes()
    const metrics: Metrics = computeMetrics(strokes, def.countsLetters)
    const blob = await canvas.current.toPng()
    onComplete({ taskId: def.id, skipped: false, blob, url: URL.createObjectURL(blob), metrics })
  }

  function skip() {
    onComplete({ taskId: def!.id, skipped: true, blob: null, url: null, metrics: null })
  }

  const onDone = () => {
    if (warm || ink > 0) void finish()
    else setConfirm('skip')
  }

  const onInk = (n: number) => {
    setInk(n)
    if (n > 0) setStarted(true)
  }

  const label = warm ? 'Warm-up' : `Task ${index} of ${total}`
  const timerPct = def?.timerSec ? Math.max(0, secs) / def.timerSec : 1
  const hint = warm || !allowAnyPointer ? 'Use your pencil. Rest your hand on the screen.' : 'Testing mode: pencil, finger or mouse.'

  const speakerBtn = (size: 'sm' | 'lg', onClick: () => void) =>
    size === 'sm' ? (
      <button onClick={onClick} aria-label="Hear it again" className="flex h-[80px] w-[80px] flex-none items-center justify-center rounded-full border-[3px] border-pink bg-pink-pale text-pink">
        <Speaker />
      </button>
    ) : (
      <button onClick={onClick} aria-label="Hear the word" className="flex h-[104px] w-[104px] flex-none items-center justify-center rounded-full bg-pink text-white shadow-[0_0_0_8px_#F8C6D8]">
        <Speaker size={54} />
      </button>
    )

  const timerPill = def?.timerSec ? (
    <div className="flex flex-none items-center gap-[14px] rounded-[40px] border-[3px] border-line bg-white py-2 pl-[10px] pr-6">
      <div className="flex h-[60px] w-[60px] items-center justify-center rounded-full" style={{ background: `conic-gradient(#E14578 0 ${timerPct * 100}%, #E9D3EE 0)` }}>
        <div className="h-11 w-11 rounded-full bg-white" />
      </div>
      <div className="text-[30px] font-semibold tabular-nums">{fmt(Math.max(0, secs))}</div>
    </div>
  ) : null

  let header
  if (warm) {
    header = (
      <div className="flex h-[84px] flex-none items-center gap-[22px]">
        {speakerBtn('sm', () => speak('Trace the lines and the circle.'))}
        <div className="text-[38px] font-semibold">Trace the lines and the circle</div>
      </div>
    )
  } else if (def.kind === 'copy' || def.kind === 'fast') {
    header = (
      <div className="flex h-[110px] flex-none items-center gap-[22px] rounded-[28px] bg-pink-pale px-6">
        <button onClick={() => speak(def.speakText)} aria-label="Hear it again" className="flex h-[70px] w-[70px] flex-none items-center justify-center rounded-full border-[3px] border-pink bg-white text-pink"><Speaker size={36} /></button>
        <div className="flex-1">
          {def.kind === 'fast' && <div className="text-[20px] text-muted">Write this as many times as you can</div>}
          <div className={`font-medium tracking-wide ${def.kind === 'copy' ? 'text-[42px]' : 'text-[44px]'}`}>{def.sentence}</div>
        </div>
        {timerPill}
      </div>
    )
  } else if (def.kind === 'dictation') {
    const words = def.words!
    header = (
      <div className="flex h-[110px] flex-none items-center gap-[26px]">
        {speakerBtn('lg', () => speak(words[wordIdx]))}
        <div className="flex flex-col gap-3">
          <div className="text-[36px] font-semibold">Tap to hear a word. Write it.</div>
          <div className="flex items-center gap-3">
            {words.map((_, i) => (
              <button
                key={i}
                onClick={() => { setWordIdx(i); speak(words[i]) }}
                className={`flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-pink text-[22px] font-semibold ${
                  i === wordIdx ? 'bg-pink text-white' : i < wordIdx ? 'bg-pink-soft text-ink' : 'bg-white text-ink'
                }`}
              >{i + 1}</button>
            ))}
            <div className="ml-2 text-[22px] text-muted">Word {wordIdx + 1} of {words.length}</div>
            {wordIdx < words.length - 1 && (
              <button onClick={() => { const n = wordIdx + 1; setWordIdx(n); speak(words[n]) }} className="ml-3 h-11 rounded-full border-[3px] border-pink bg-white px-5 text-[20px] font-semibold text-pink-dark">Next word →</button>
            )}
          </div>
        </div>
      </div>
    )
  } else if (def.kind === 'shapes') {
    header = (
      <div className="flex h-[110px] flex-none items-center gap-[22px] rounded-[28px] bg-pink-pale px-6">
        <button onClick={() => speak(def.speakText)} aria-label="Hear it again" className="flex h-[70px] w-[70px] flex-none items-center justify-center rounded-full border-[3px] border-pink bg-white text-pink"><Speaker size={36} /></button>
        <div className="flex-1 text-[36px] font-semibold">Copy the shapes</div>
        <ShapePreview />
      </div>
    )
  } else {
    header = (
      <div className="flex h-[96px] flex-none items-center gap-[22px]">
        {speakerBtn('sm', () => speak(def.speakText))}
        <div className={`flex-1 font-semibold leading-tight ${def.kind === 'free' ? 'text-[36px]' : 'text-[38px]'}`}>
          {def.title}{def.sub && <span className="ml-4 text-[24px] font-normal text-muted">{def.sub}</span>}
        </div>
        {timerPill}
      </div>
    )
  }

  const ready = warm ? ink > 0 : ink > 0 && (def.kind !== 'dictation' || true)

  return (
    <div className="absolute inset-0 flex flex-col">
      <TopBar label={label} idx={index} total={total} onLock={() => setConfirm('exit')} />
      <div className="flex min-h-0 flex-1 flex-col gap-[18px] px-10 pb-8">
        {header}
        <div className="flex min-h-0 flex-1 gap-5">
          <div className="relative flex-1 overflow-hidden rounded-[28px] border-[3px] border-line bg-paper">
            <WritingCanvas
              ref={canvas}
              guide={guide}
              rowLabels={def?.kind === 'dictation'}
              ink={warm ? '#E14578' : '#26304f'}
              disabled={timeUp || busy}
              allowAnyPointer={allowAnyPointer}
              hint={hint}
              onInkChange={onInk}
            />
            {warm && <div className="pointer-events-none absolute bottom-[22px] right-7 text-[20px] text-muted">Warm-up is not scored</div>}
            {timeUp && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/70 text-[64px] font-bold text-pink">Time's up!</div>
            )}
          </div>
          <ToolRail ready={ready} onUndo={() => canvas.current?.undo()} onClear={() => canvas.current?.clear()} onDone={onDone} />
        </div>
      </div>

      {confirm === 'skip' && (
        <Modal
          title="Nothing written yet"
          actions={<>
            <button className={btnGhost} onClick={() => setConfirm(null)}>Keep going</button>
            <button className={btnPrimary} onClick={skip}>Skip this task</button>
          </>}
        >Grown-ups: this task is empty. You can go back and write, or skip it (skipped tasks are left out of the analysis).</Modal>
      )}
      {confirm === 'exit' && (
        <Modal
          title="Stop the test?"
          actions={<>
            <button className={btnGhost} onClick={() => setConfirm(null)}>Keep going</button>
            <button className={btnPrimary} onClick={onExit}>Stop and go back</button>
          </>}
        >Grown-ups only. Stopping discards everything written so far.</Modal>
      )}
    </div>
  )
}
