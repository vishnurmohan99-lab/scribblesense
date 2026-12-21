import { useEffect, useRef, useState } from 'react'
import { Banner } from '../components/Banner'
import { Toast } from '../components/Toast'
import { Modal, btnGhost, btnPrimary } from '../components/Modal'
import { WritingCanvas, type CanvasHandle, type GuideKind, type TraceLive } from '../components/WritingCanvas'
import { computeMetrics } from '../lib/metrics'
import { computeTaskStats } from '../lib/taskStats'
import { onSpeaking, speak, stopSpeaking } from '../lib/speech'
import type { TaskDef } from '../lib/tasks'
import type { TaskResult } from '../types'

interface Props {
  /** null = warm-up (not scored) */
  def: TaskDef | null
  /** 0 = warm-up, 1..4 = tasks */
  index: number
  allowAnyPointer: boolean
  onComplete: (r: TaskResult | null) => void
  onExit: () => void
}

const PEN_COLORS = ['#26304f', '#E14578', '#7B4FD0', '#1E8E5A', '#F17105']
const PEN_WIDTHS: [number, number][] = [[0.7, 3], [1, 6], [1.7, 11]]
const WARM_PROMPT = 'Trace the lines and the circle'
const GOOD = '#3F8F5F'

export function DrawScreen({ def, index, allowAnyPointer, onComplete, onExit }: Props) {
  const warm = def === null
  const canvas = useRef<CanvasHandle>(null)
  const [n, setN] = useState(0)
  const [penC, setPenC] = useState(PEN_COLORS[0])
  const [penW, setPenW] = useState(1)
  const [wordIdx, setWordIdx] = useState(0)
  const [trace, setTrace] = useState<TraceLive>({ cov: 0, off: false, side: '', offPct: 0 })
  const [warn, setWarn] = useState(false)
  const [toast, setToast] = useState('')
  const [confirmExit, setConfirmExit] = useState(false)
  // a task with very little on it asks once "have you finished?"; tapping the tick again moves on
  const askedFinished = useRef(false)
  const [busy, setBusy] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [cheer, setCheer] = useState<{ id: number; text: string } | null>(null)
  const toastTimer = useRef<number>()

  useEffect(() => onSpeaking(setSpeaking), [])

  // a friendly mascot cheers at a few moments (never on every stroke)
  const cheered = useRef(new Set<number>())
  useEffect(() => {
    const msg = n === 1 ? 'Nice start!' : n === 4 ? 'You are doing great!' : n === 8 ? 'Wow, keep going!' : ''
    if (!msg || cheered.current.has(n)) return
    cheered.current.add(n)
    setCheer({ id: n, text: msg })
    const t = window.setTimeout(() => setCheer(null), 2400)
    return () => window.clearTimeout(t)
  }, [n])

  const guide: GuideKind = warm ? 'warmup' : def.key === 't4' ? 'shape' : 'lines'
  const isT2 = def?.key === 't2'
  const isT3 = def?.key === 't3'
  const isT4 = def?.key === 't4'
  const started = n > 0 || trace.cov > 0 || trace.off

  const say = (m: string) => {
    setToast(m)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 2200)
  }

  // read the instruction aloud when the exercise opens (dictation reads the first word)
  useEffect(() => {
    const t = window.setTimeout(() => speak(isT3 ? def!.words![0] : warm ? WARM_PROMPT : def.speakText), 450)
    return () => { window.clearTimeout(t); window.clearTimeout(toastTimer.current); stopSpeaking() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const speakPrompt = () => speak(isT3 ? def!.words![wordIdx] : warm ? WARM_PROMPT : def.speakText)

  async function done() {
    if (busy || !canvas.current) return
    if (!warm && !n) { say('Write something first, then tap the tick'); return }
    if (warm) { onComplete(null); return }
    setBusy(true)
    const strokes = canvas.current.getStrokes().slice()
    const { w, h } = canvas.current.getSize()
    const metrics = computeMetrics(strokes, def.countsLetters)
    const blob = await canvas.current.toPng()
    const trace = isT4 ? canvas.current.getTrace() : undefined
    const stats = computeTaskStats(strokes, w, metrics, !isT4, trace ? 100 - Math.round(trace.acc) : undefined, def.id !== 'letters')
    const little =
      def.id === 'letters' ? stats.glyphs < Math.min(8, Math.ceil((def.expectedLetters?.length ?? 10) / 2))
      : def.id === 'copy' ? stats.glyphs < 8
      : def.id === 'dictation' ? stats.rowsUsed < 3
      : (trace?.cov ?? 0) < 40
    if (little && !askedFinished.current) {
      askedFinished.current = true
      setBusy(false)
      say(isT4 ? 'Have you finished? Keep tracing, or tap the tick again' : isT3 ? 'Have you written all the words? Tap the tick again if you are done' : 'Have you finished? Write a bit more, or tap the tick again')
      return
    }
    onComplete({
      taskId: def.id, blob, url: URL.createObjectURL(blob), metrics, strokes, width: w, height: h,
      trace, stats,
    })
  }

  const title = warm ? 'Warm-up' : `Task ${index} of 4`
  const sub = warm ? 'Not scored' : def.sub
  const prompt = warm ? WARM_PROMPT : def.prompt

  const chipText = !started ? 'Start at the green dot' : trace.off ? (trace.side === 'out' ? 'Outside the line' : 'Inside the line') : 'On the line. Keep going!'
  const chipBg = !started ? '#fff' : trace.off ? '#C9243F' : GOOD
  const chipInk = !started ? '#494268' : '#fff'
  const liveMsg = !started ? '' : trace.off ? (trace.side === 'out' ? 'Outside the line. Move in' : 'Inside the line. Move out') : trace.cov >= 90 ? 'Well done! Tap the tick' : trace.cov >= 50 ? 'Halfway there!' : ''
  const ringW = trace.off || trace.cov >= 90 ? 8 : 0
  const ringC = trace.off ? '#E0314B' : '#3F9D62'
  const glowC = trace.off ? 'rgba(224,49,75,.28)' : trace.cov >= 90 ? 'rgba(46,158,99,.25)' : 'transparent'
  const hint = isT4 ? `Start at the green dot and trace the ${def.shape ?? 'shape'}` : allowAnyPointer ? 'Write here. Pencil, finger or mouse.' : 'Use your pencil. Rest your hand on the screen.'

  const iconBtn = 'flex h-14 w-14 items-center justify-center rounded-[18px] bg-[#FCE9F1]'

  return (
    <div className="absolute inset-0">
      <Banner title={title} sub={sub} dots={index} onBack={() => setConfirmExit(true)} />
      <div className="absolute inset-x-0 top-[182px] text-center text-[22px] font-bold leading-[30px] text-ink">{prompt}</div>

      <div className="absolute inset-x-[23px] top-[218px] flex h-[866px] flex-col gap-2 rounded-[25px]">
        <div className="flex min-h-[62px] flex-none items-center gap-[14px] rounded-[36px] bg-white px-[10px] py-2 shadow-[0_6px_20px_rgba(123,79,208,.12)]">
          <button onClick={speakPrompt} aria-label="Hear it" className={`flex h-14 w-14 flex-none items-center justify-center rounded-full bg-pink ${speaking ? 'animate-ring' : ''}`}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9h4l5-4v14l-5-4H3z" /><path d="M16 8.5a5 5 0 0 1 0 7" /><path d="M18.5 6a8.5 8.5 0 0 1 0 12" /></svg>
          </button>
          {isT2 && <div className="min-w-0 flex-1 rounded-[18px] bg-white px-4 py-[6px] text-[24px] leading-tight">{def.sentence}</div>}
          {isT3 && (
            <div className="flex items-center gap-2">
              {def.words!.map((_, i) => (
                <button
                  key={i}
                  onClick={() => { setWordIdx(i); speak(def.words![i]) }}
                  className="flex h-12 items-center gap-[6px] rounded-3xl border-[3px] border-pink pl-[10px] pr-3 text-[20px] font-bold"
                  style={{ background: i === wordIdx ? '#E14578' : i < wordIdx ? '#F8C6D8' : '#fff', color: i === wordIdx ? '#fff' : '#494268' }}
                >
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" /><path d="M15.5 9a4 4 0 0 1 0 6" /><path d="M18 6.5a8 8 0 0 1 0 11" /></svg>
                  {i + 1}
                </button>
              ))}
            </div>
          )}
          {isT4 && (
            <div className="flex min-w-0 flex-1 flex-col gap-[6px]">
              <div className="self-start rounded-[20px] px-4 py-[6px] text-[19px] font-bold" style={{ background: chipBg, color: chipInk }}>{chipText}</div>
              <div className="flex items-center gap-[10px]">
                <div className="h-[10px] flex-1 overflow-hidden rounded-[5px] bg-white"><div className="h-full bg-[#3F8F5F]" style={{ width: `${trace.cov}%` }} /></div>
                <div className="min-w-[90px] text-[16px]">Traced {trace.cov}%</div>
                <div className="whitespace-nowrap rounded-[14px] px-3 py-[3px] text-[16px] font-bold" style={{ background: trace.offPct > 0 ? '#C9243F' : '#fff', color: trace.offPct > 0 ? '#fff' : '#494268' }}>Outside {trace.offPct}%</div>
              </div>
            </div>
          )}
          <div className="ml-auto flex gap-3">
            <button className={iconBtn} title="Undo" aria-label="Undo" onClick={() => canvas.current?.undo()}>
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#E14578" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></svg>
            </button>
            <button className={iconBtn} title="Clear" aria-label="Clear" onClick={() => canvas.current?.clear()}>
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#E14578" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 12a8 8 0 1 1-3-6.2" /><path d="M20 3v5h-5" /></svg>
            </button>
          </div>
        </div>

        <div className="flex h-14 flex-none items-center gap-[14px] rounded-[30px] bg-white px-5 shadow-[0_6px_20px_rgba(123,79,208,.12)]">
          <div className="text-[14px] font-bold uppercase tracking-[.08em] text-[#7a6f96]">Colour</div>
          <div className="flex gap-3">
            {PEN_COLORS.map((c) => (
              <button key={c} aria-label={`Pen colour ${c}`} onClick={() => setPenC(c)} className="h-9 w-9 rounded-full border-[3px] border-white" style={{ background: c, boxShadow: `0 0 0 ${penC === c ? 3 : 0}px ${c}` }} />
            ))}
          </div>
          <div className="mx-[6px] h-[30px] w-[2px] bg-[#E4C4EC]" />
          <div className="text-[14px] font-bold uppercase tracking-[.08em] text-[#7a6f96]">Thickness</div>
          <div className="flex gap-[10px]">
            {PEN_WIDTHS.map(([w, h]) => (
              <button key={w} aria-label={`Pen thickness ${w}`} onClick={() => setPenW(w)} className="flex h-10 w-[52px] items-center justify-center rounded-[14px] border-[3px]" style={{ background: penW === w ? '#fff' : 'transparent', borderColor: penW === w ? '#E14578' : '#fff' }}>
                <div className="w-[26px] rounded-[10px]" style={{ height: h, background: penC }} />
              </button>
            ))}
          </div>
        </div>

        <div className="relative min-h-0 flex-1 overflow-hidden rounded-[30px] border-[5px] border-pink bg-[#FFFDFB] shadow-[0_12px_32px_rgba(225,69,120,.20)]">
          <WritingCanvas
            ref={canvas}
            guide={guide}
            rowLabels={isT3}
            shape={def?.vertices}
            penColor={penC}
            penWidth={penW}
            disabled={busy}
            allowAnyPointer={allowAnyPointer}
            onToast={say}
            onInkChange={setN}
            onTrace={setTrace}
            onWarn={setWarn}
          />
          {cheer && (
            <div key={cheer.id} className="pointer-events-none absolute bottom-3 left-3 z-10 flex items-end gap-2 animate-cheer">
              <img src="/assets/m5.png" alt="" className="h-[84px] animate-wiggle" />
              <div className="mb-3 rounded-[22px] rounded-bl-md bg-white px-4 py-2 text-[20px] font-bold text-pink-dark shadow-[0_6px_18px_rgba(123,79,208,.25)]">{cheer.text}</div>
            </div>
          )}
          {warm && (
            <div className="pointer-events-none absolute bottom-[18px] left-1/2 flex -translate-x-1/2 items-center gap-[10px] whitespace-nowrap rounded-[30px] bg-white py-2 pl-3 pr-5 text-[19px] text-ink shadow-[0_4px_14px_rgba(73,66,104,.12)]">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-pink"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7" /></svg></span>
              Warm-up is not scored
            </div>
          )}
          {warn && !isT4 && (
            <>
              <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 0 8px #E0314B, inset 0 0 60px rgba(224,49,75,.28)' }} />
              <div className="pointer-events-none absolute bottom-[22px] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-[30px] bg-[#C9243F] px-[26px] py-[10px] text-[24px] font-bold text-white shadow-[0_6px_18px_rgba(0,0,0,.2)]">{warm ? 'Outside the line. Go back to the dots' : 'Outside your line. Go back'}</div>
            </>
          )}
          {isT4 && (
            <>
              <div className="pointer-events-none absolute inset-0 rounded-2xl transition-[box-shadow] duration-150" style={{ boxShadow: `inset 0 0 0 ${ringW}px ${ringC}, inset 0 0 60px ${glowC}` }} />
              {liveMsg && (
                <div key={liveMsg} className="pointer-events-none absolute bottom-[22px] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-[30px] px-[26px] py-[10px] text-[24px] font-bold text-white shadow-[0_6px_18px_rgba(0,0,0,.2)] animate-pop" style={{ background: trace.off ? '#C9243F' : GOOD }}>{liveMsg}</div>
              )}
            </>
          )}
          {!warm && !started && (
            <div className="pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-[14px] rounded-[26px] border-[3px] border-[#EECBF4] bg-white px-7 py-4 text-[22px] shadow-[0_8px_24px_rgba(60,40,90,.1)]">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#E14578" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20l1-4L16 5l3 3L8 19z" /><path d="M14 7l3 3" /></svg>
              {hint}
            </div>
          )}
        </div>
      </div>

      <button onClick={done} disabled={busy} className={`absolute left-[232px] top-[1108px] flex h-[65px] w-[370px] items-center justify-center gap-[10px] rounded-[30px] bg-[rgba(217,22,86,0.8)] text-[24px] font-bold text-white shadow-[0_4px_4px_rgba(0,0,0,.25)] ${n > 0 || warm ? 'animate-ring' : 'opacity-90'}`}>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7" /></svg>
        Done
      </button>

      <Toast text={toast} />
      {confirmExit && (
        <Modal title="Stop the test?" actions={<>
          <button className={btnGhost} onClick={() => setConfirmExit(false)}>Keep going</button>
          <button className={btnPrimary} onClick={onExit}>Stop and go back</button>
        </>}>Grown-ups only. Stopping discards everything written so far.</Modal>
      )}
    </div>
  )
}
