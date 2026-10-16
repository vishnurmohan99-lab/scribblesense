import { useMemo, useState } from 'react'
import { Banner } from '../components/Banner'
import { Modal, btnGhost, btnPrimary } from '../components/Modal'
import { LV, buildCards, overallView } from '../lib/cards'
import { caption, highlights } from '../lib/highlights'
import { buildTaskDetails } from '../lib/taskDetails'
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
  /** enough writing to review, but the AI result is missing */
  aiMissing: boolean
  aiStatus: 'running' | 'done' | 'error'
  onRetryAi: () => void
}

const fmtDur = (s: number) => `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')} s`

export function ResultsScreen(p: Props) {
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [confirm, setConfirm] = useState<'delete' | 'retake' | 'leave' | null>(null)
  const name = p.child.firstName.trim() || 'your child'
  const tracingTask = p.tasks.find((t) => t.key === 't4')!
  const tracing = p.results.find((r) => r.taskId === 'tracing')?.trace

  const cards = useMemo(() => buildCards(p.ai, p.agg, tracing, tracingTask.shape ?? 'shape', p.aiMissing), [p.ai, p.agg, tracing, tracingTask.shape, p.aiMissing])
  const ov = overallView(p.ai, name, p.aiMissing)
  const O = LV[ov.l]

  const details = useMemo(() => buildTaskDetails(p.tasks, p.results, p.ai), [p.tasks, p.results, p.ai])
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
        details: details.map((d) => ({
          title: `Task ${d.n}: ${d.def.label}`, l: d.l, headline: d.headline, asked: d.asked, written: d.written,
          words: d.words, lines: d.rows.map((x) => `${x.kind}: ${x.text}${x.src === 'pen' ? ' (measured)' : ''}`),
        })),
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
        {p.aiMissing && (
          <div className="flex items-center gap-3 rounded-2xl border-[3px] border-watch bg-watch-tint px-4 py-3 text-[18px] font-bold text-watch-ink">
            <div className="flex-1">
              {p.aiStatus === 'running' ? 'The AI review is still running. This page fills in by itself when it is ready.' : 'The AI review did not finish.'}
            </div>
            {p.aiStatus !== 'running' && (
              <button onClick={p.onRetryAi} className="h-12 rounded-[24px] bg-pink px-5 text-[18px] font-bold text-white">Try AI review again</button>
            )}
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

        <div className="text-[26px] font-bold">Task by task</div>
        <div className="flex flex-col gap-[14px]">
          {details.map((d, di) => {
            const L = LV[d.l]
            const t = thumbs[di]
            return (
              <div key={d.r.taskId} className="animate-fade-up rounded-[25px] bg-[#EECBF4] p-3" style={{ animationDelay: `${0.9 + di * 0.12}s` }}>
                <div className="mb-2 flex items-center gap-3 px-1">
                  <div className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-pink text-[20px] font-bold text-white">{d.n}</div>
                  <div className="flex-1">
                    <div className="text-[21px] font-bold leading-tight">{d.def.label}</div>
                    <div className="text-[15px] leading-tight text-ink">{d.asked}</div>
                  </div>
                  <div className="flex items-center gap-2 rounded-[20px] px-[14px] py-1 text-[17px] font-bold" style={{ background: L.tint, color: L.ink }}><span>{L.sym}</span>{L.rate}</div>
                </div>
                <div className="flex gap-3 rounded-[20px] bg-white p-3">
                  <div className="w-[290px] flex-none">
                    <div className="relative overflow-hidden rounded-[14px] bg-[#FFFEFA]" style={{ aspectRatio: `${d.r.width} / ${d.r.height}` }}>
                      <img src={d.r.url} alt={`${d.def.label} sample`} className="absolute inset-0 h-full w-full" />
                      {t.boxes.map((b, i) => (
                        <div key={i} className="absolute box-border rounded-lg border-[3px]" style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%`, borderColor: b.c }} />
                      ))}
                    </div>
                    <div className="mt-1 text-[14px] leading-tight text-ink">{t.cap}</div>
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <div className="text-[17px] font-bold leading-snug">{d.headline}</div>
                    {d.written && (
                      <div className="rounded-xl bg-[#FFFEFA] px-3 py-1 text-[16px]"><span className="text-ink">Written: </span><span className="font-hand text-[22px]">“{d.written}”</span></div>
                    )}
                    {d.words && (
                      <div className="flex flex-wrap gap-2">
                        {d.words.map((w, i) => (
                          <div key={i} className="rounded-xl px-3 py-1 text-[15px] font-bold" style={{ background: w.correct ? LV.g.tint : LV.r.tint, color: w.correct ? LV.g.ink : LV.r.ink }}>
                            {w.correct ? '✓' : '✗'} {w.expected}{w.correct ? '' : ` → ${w.written || '(missing)'}`}
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex flex-col gap-[6px]">
                      {d.rows.map((x, i) => {
                        const XL = LV[x.l]
                        return (
                          <div key={i} className="flex items-start gap-2 text-[15px] leading-snug">
                            <span className="mt-[1px] w-4 flex-none text-center" style={{ color: XL.dot }}>{XL.sym}</span>
                            <span><span className="font-bold capitalize">{x.kind}:</span> {x.text}{x.src === 'pen' && <span className="ml-1 text-[12px] text-ink">(measured)</span>}</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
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
