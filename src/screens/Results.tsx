import { useMemo, useState } from 'react'
import { Banner } from '../components/Banner'
import { Modal, btnGhost, btnPrimary } from '../components/Modal'
import { LV, buildCards, overallView } from '../lib/cards'
import { caption, highlights } from '../lib/highlights'
import { downloadPdf } from '../lib/pdf'
import type { AggregateMetrics } from '../lib/metrics'
import type { TaskDef } from '../lib/tasks'
import type { AiAssessment, ChildInfo, TaskResult } from '../types'

interface Props {
  child: ChildInfo
  ai: AiAssessment | null
  tasks: TaskDef[]
  results: TaskResult[]
  agg: AggregateMetrics
  durationSec: number
  demo: boolean
  saved: boolean
  canSave: boolean
  onSave: () => Promise<void>
  onDeleteData: () => Promise<void>
  onRetake: () => void
}

const fmtDur = (s: number) => `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')} s`

export function ResultsScreen(p: Props) {
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [confirm, setConfirm] = useState<'delete' | 'retake' | 'leave' | null>(null)
  const name = p.child.firstName.trim() || 'your child'
  const tracingTask = p.tasks.find((t) => t.key === 't4')!
  const tracing = p.results.find((r) => r.taskId === 'tracing')?.trace

  const cards = useMemo(() => buildCards(p.ai, p.agg, tracing, tracingTask.shape ?? 'shape'), [p.ai, p.agg, tracing, tracingTask.shape])
  const ov = overallView(p.ai, name)
  const O = LV[ov.l]

  const thumbs = p.results.map((r) => {
    const t = p.tasks.find((x) => x.id === r.taskId)!
    const boxes = r.taskId === 'tracing' ? [] : highlights(r.strokes, r.width, r.height)
    const aiNote = p.ai?.sampleNotes?.[r.taskId]
    return { r, t, boxes, cap: caption(r.taskId, boxes, r.trace, t.shape), aiNote }
  })

  async function save() {
    setSaving(true); setMsg('')
    try { await p.onSave(); setMsg('Report saved') } catch { setMsg("Couldn't save. Please try again.") }
    setSaving(false)
  }
  async function pdf() {
    try {
      setMsg('Making the PDF…')
      await downloadPdf({
        child: p.child, dateLabel: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
        durationLabel: fmtDur(p.durationSec), overall: { title: ov.title, text: ov.text, l: ov.l },
        cards, agg: p.agg, demo: p.demo, tips: p.ai?.tips ?? [],
        samples: thumbs.map((x) => ({ title: x.t.label, blob: x.r.blob, note: x.aiNote ?? x.cap })),
      })
      setMsg('')
    } catch { setMsg("Couldn't make the PDF. Please try again.") }
  }

  const srcLabel = (s: 'ai' | 'pen') => (s === 'pen' ? 'Measured from pen data' : p.demo ? 'Example (demo mode)' : 'AI review of the images')

  return (
    <div className="absolute inset-0">
      <Banner title={`Results for ${name}`} sub={`Age ${p.child.age} · ${p.child.hand}-handed · Grown-ups only`} onBack={() => setConfirm('leave')} />
      <div className="absolute inset-x-0 bottom-0 top-[184px] flex flex-col gap-4 overflow-y-auto px-7 pb-10 pt-[6px]">
        {p.demo && (
          <div className="rounded-2xl border-[3px] border-concern bg-concern-tint px-4 py-2 text-[18px] font-bold text-concern-ink">
            Demo mode: the AI parts are example results, not based on {name}'s writing.
          </div>
        )}
        <div className="flex animate-pop items-center gap-[26px] rounded-[25px] border-[3px] px-7 py-5" style={{ background: O.tint, borderColor: O.dot }}>
          <div className="flex h-[70px] w-[70px] flex-none items-center justify-center rounded-full text-[38px] font-bold text-[#201a10]" style={{ background: O.dot }}>{O.sym}</div>
          <div className="flex flex-1 flex-col gap-[6px]">
            <div className="text-[38px] font-bold leading-[1.1]" style={{ color: O.ink }}>{ov.title}</div>
            <div className="text-[20px] leading-[1.4]">{ov.text}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-[14px]">
          {cards.map((k, ci) => {
            const L = LV[k.l]
            return (
              <div key={k.title} className="flex animate-fade-up flex-col gap-[9px] rounded-[25px] border-[3px] border-t-[8px] border-[#EECBF4] bg-white px-[18px] py-4" style={{ borderTopColor: L.dot, animationDelay: `${0.15 + ci * 0.08}s` }}>
                <div className="flex items-center gap-[10px]">
                  <div className="flex h-[46px] w-[46px] flex-none items-center justify-center rounded-full font-bold" style={{ background: L.tint, color: L.ink, fontSize: k.gs }}>{k.glyph}</div>
                  <div className="text-[18px] font-bold leading-[1.2]">{k.title}</div>
                </div>
                <div className="flex items-center gap-2 self-start rounded-[20px] px-[14px] py-1 text-[17px] font-bold" style={{ background: L.tint, color: L.ink }}><span>{L.sym}</span>{L.rate}</div>
                <div className="text-[17px] leading-[1.4]">{k.line}</div>
                <div className="text-[14px] text-ink">{srcLabel(k.src)}</div>
              </div>
            )
          })}
          <div className="col-span-2 flex flex-col justify-center gap-[10px] rounded-[25px] bg-[#EECBF4] px-[18px] py-4 text-[17px]">
            <div className="text-[19px] font-bold">How to read</div>
            <div className="flex gap-[10px]"><span style={{ color: LV.g.dot }}>●</span>On track</div>
            <div className="flex gap-[10px]"><span style={{ color: LV.a.dot }}>▲</span>Watch</div>
            <div className="flex gap-[10px]"><span style={{ color: LV.r.dot }}>■</span>Review</div>
          </div>
        </div>

        <div className="text-[26px] font-bold">Writing samples</div>
        <div className="grid grid-cols-2 gap-[14px]">
          {thumbs.map(({ r, t, boxes, cap, aiNote }, ti) => (
            <div key={r.taskId} style={{ animationDelay: `${0.9 + ti * 0.1}s` }} className="flex animate-fade-up flex-col gap-[6px] rounded-[25px] bg-[#EECBF4] p-3">
              <div className="relative overflow-hidden rounded-[14px] bg-[#FFFEFA]" style={{ aspectRatio: `${r.width} / ${r.height}` }}>
                <img src={r.url} alt={`${t.label} sample`} className="absolute inset-0 h-full w-full" />
                {boxes.map((b, i) => (
                  <div key={i} className="absolute box-border rounded-lg border-[3px]" style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%`, borderColor: b.c }} />
                ))}
              </div>
              <div className="text-[18px] font-bold">{t.label}</div>
              <div className="text-[15px]">{cap}</div>
              {aiNote && <div className="text-[15px] text-ink">{aiNote}</div>}
            </div>
          ))}
        </div>

        {p.ai && (
          <>
            <div className="text-[26px] font-bold">Practice ideas</div>
            <div className="grid grid-cols-1 gap-[14px]">
              {p.ai.tips.map((t, i) => (
                <div key={i} style={{ animationDelay: `${1.3 + i * 0.12}s` }} className="flex animate-fade-up gap-[14px] rounded-[25px] border-[3px] border-[#EECBF4] bg-white px-5 py-4">
                  <div className="flex h-[42px] w-[42px] flex-none items-center justify-center rounded-full bg-pink text-[22px] font-bold text-white">{i + 1}</div>
                  <div className="flex flex-col gap-[6px]"><div className="text-[19px] font-bold">{t.title}</div><div className="text-[17px] leading-[1.4]">{t.detail}</div></div>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="flex flex-wrap items-center gap-[14px]">
          <button onClick={save} disabled={saving || p.saved || !p.canSave} className="h-[62px] rounded-[30px] bg-[rgba(217,22,86,0.8)] px-8 text-[21px] font-bold text-white shadow-[0_4px_4px_rgba(0,0,0,.25)] disabled:opacity-50">{p.saved ? 'Saved ✓' : saving ? 'Saving…' : 'Save report'}</button>
          <button onClick={pdf} className="h-[62px] rounded-[30px] border-[3px] border-pink bg-white px-8 text-[21px] font-bold text-pink-dark">Share as PDF</button>
          <button onClick={() => setConfirm('retake')} className="h-[62px] rounded-[30px] border-[3px] border-[#CFC2D6] bg-white px-[30px] text-[21px] font-bold">Retake test</button>
        </div>
        {msg && <div className="text-[19px] font-bold">{msg}</div>}
        {!p.canSave && !p.saved && <div className="text-[17px] text-ink">{p.demo ? 'Demo mode: nothing is stored.' : 'Nothing to save yet.'}</div>}
        {p.saved && <button className="self-start text-[18px] font-bold text-concern-ink underline" onClick={() => setConfirm('delete')}>Delete this child's data</button>}
        <div className="border-t-2 border-[#EECBF4] pt-3 text-[17px] leading-[1.5] text-ink">
          This is a screening tool, not a medical diagnosis. Pen measurements (speed, pauses, pressure, tracing) come from your stylus data; the other skills are judged by AI from the writing samples and should be checked by an adult.
        </div>
      </div>

      {confirm === 'retake' && (
        <Modal title="Retake the test?" actions={<>
          <button className={btnGhost} onClick={() => setConfirm(null)}>Cancel</button>
          <button className={btnPrimary} onClick={p.onRetake}>Retake</button>
        </>}>{p.saved ? 'Your saved report stays. ' : 'This report has not been saved and will be lost. '}You will go back to setup.</Modal>
      )}
      {confirm === 'leave' && (
        <Modal title="Leave the results?" actions={<>
          <button className={btnGhost} onClick={() => setConfirm(null)}>Stay</button>
          <button className={btnPrimary} onClick={p.onRetake}>Leave</button>
        </>}>{p.saved ? 'Your saved report stays in your account.' : 'This report has not been saved and will be lost.'}</Modal>
      )}
      {confirm === 'delete' && (
        <Modal title={`Delete ${name}'s data?`} actions={<>
          <button className={btnGhost} onClick={() => setConfirm(null)}>Cancel</button>
          <button className={btnPrimary} onClick={async () => { try { await p.onDeleteData() } catch { setMsg("Couldn't delete. Please try again."); setConfirm(null) } }}>Delete everything</button>
        </>}>This permanently removes the child's details, all writing images, measurements and results from your account. It cannot be undone.</Modal>
      )}
    </div>
  )
}
