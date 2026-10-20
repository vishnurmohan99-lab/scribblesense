import { useEffect, useMemo, useRef, useState } from 'react'
import { Banner } from '../components/Banner'
import { Modal, btnGhost, btnPrimary } from '../components/Modal'
import { LV, buildAssessment, buildCards, overallView, type Lv } from '../lib/cards'
import { SKILL_NAME, levelOf, scoreAssessment } from '../lib/scoring'
import { caption, highlights } from '../lib/highlights'
import { downloadPagePdf } from '../lib/pagePdf'
import { buildTaskDetails } from '../lib/taskDetails'
import type { TileState } from '../lib/checks'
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

const TILE: Record<TileState, { label: string; bg: string; bd: string; ink: string; mark: string }> = {
  ok: { label: 'produced', bg: '#E4F4E8', bd: '#3F9D62', ink: '#1E5A33', mark: '' },
  missing: { label: 'not produced', bg: '#FBE6E3', bd: '#D6493F', ink: '#8A2A22', mark: '' },
  flipped: { label: 'reversed', bg: '#FBF1D6', bd: '#D9A441', ink: '#5C4410', mark: '↺' },
  misshapen: { label: 'poorly formed', bg: '#FBF1D6', bd: '#D9A441', ink: '#5C4410', mark: '~' },
}
const WORD_STYLE: Record<'ok' | 'reversal' | 'wrong' | 'missing' | 'extra', React.CSSProperties> = {
  ok: { background: '#E4F4E8', color: '#1E5A33' },
  reversal: { background: '#FBF1D6', color: '#5C4410' },
  wrong: { background: '#FBE6E3', color: '#8A2A22' },
  missing: { background: '#FBE6E3', color: '#8A2A22' },
  extra: { background: '#FBF1D6', color: '#5C4410' },
}

const fmtDur = (s: number) => `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')} s`
const card = 'rounded-[28px] bg-white shadow-[0_8px_24px_rgba(168,42,89,0.10)]'
const h2 = 'mt-[10px] flex items-center gap-3 text-[28px] font-bold text-[#2b2540]'

/** Progress ring from the design. `pct` animates from empty to full on first show. */
function Ring({ size, r, stroke, color, track, pct, children }: { size: number; r: number; stroke: number; color: string; track: string; pct: number; children?: React.ReactNode }) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true))
    return () => cancelAnimationFrame(id)
  }, [])
  const c = 2 * Math.PI * r
  const half = size / 2
  return (
    <div className="relative flex-none" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={half} cy={half} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={half} cy={half} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${on ? (Math.max(0, Math.min(100, pct)) / 100) * c : 0} 999`}
          style={{ transition: 'stroke-dasharray 1.1s cubic-bezier(.2,.8,.2,1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">{children}</div>
    </div>
  )
}

export function ResultsScreen(p: Props) {
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [confirm, setConfirm] = useState<'delete' | 'retake' | 'leave' | null>(null)
  const pageRef = useRef<HTMLDivElement>(null)
  const name = p.child.firstName.trim() || 'your child'
  const tracingTask = p.tasks.find((t) => t.key === 't4')!
  const tracing = p.results.find((r) => r.taskId === 'tracing')?.trace

  // per-task detail first: its checks can make the skill cards and the verdict stricter
  const details = useMemo(() => buildTaskDetails(p.tasks, p.results, p.ai, p.child.age, p.demo), [p.tasks, p.results, p.ai, p.child.age, p.demo])
  const sc = useMemo(() => scoreAssessment({ tasks: p.tasks, results: p.results, details, ai: p.ai, age: p.child.age, demo: p.demo }), [p.tasks, p.results, details, p.ai, p.child.age, p.demo])
  const cards = useMemo(() => {
    const flipped = new Set<string>()
    for (const d of details) d.flipped.forEach((c) => flipped.add(c))
    const dictation = details.find((d) => d.dictation)?.dictation
    const copy = details.find((d) => d.copy)?.copy
    return buildCards(sc, p.ai, p.agg, tracing, tracingTask.shape ?? 'shape', p.child.age, [...flipped], dictation, copy, p.aiMissing)
  }, [sc, p.ai, p.agg, tracing, tracingTask.shape, p.child.age, details, p.aiMissing])
  const ov = overallView(p.ai, name, p.aiMissing, cards, sc)
  const O = LV[ov.l]
  const score = sc.total
  const asmt = useMemo(() => buildAssessment(p.ai, cards, ov.l, ov.adjusted), [p.ai, cards, ov.l, ov.adjusted])
  const A = LV[asmt.l]
  const counts = (['g', 'a', 'r'] as Lv[]).map((l) => ({ l, n: cards.filter((c) => c.l === l).length, t: LV[l].rate }))

  async function save() {
    setSaving(true); setMsg('')
    try { await p.onSave(); setMsg('Report saved') } catch { setMsg("Couldn't save. Please try again.") }
    setSaving(false)
  }
  async function pdf() {
    if (!pageRef.current) return
    try {
      setMsg('Making the PDF…')
      const date = new Date()
      await downloadPagePdf(pageRef.current, {
        title: 'Handwriting screening report',
        who: `${name} · Age ${p.child.age} · ${p.child.hand}-handed`,
        when: `${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}\nTook ${fmtDur(p.durationSec)}`,
        fileName: `scribblesense-${p.child.firstName.replace(/[^\w-]+/g, '_')}-${date.toISOString().slice(0, 10)}.pdf`,
      })
      setMsg('')
    } catch { setMsg("Couldn't make the PDF. Please try again.") }
  }

  const srcLabel = (s: 'ai' | 'pen' | 'check' | 'mix') =>
    s === 'pen' ? 'Measured from pen data' : s === 'check' ? 'Checked against the right answers' : p.demo ? 'Example (demo mode)' : s === 'mix' ? 'AI review + pen measurements' : 'AI review of the images'
  const pct = (w: number) => `${Math.round(w * 1000) / 10}%`

  return (
    <div className="absolute inset-0">
      <Banner title={`Results for ${name}`} sub={`Age ${p.child.age} · ${p.child.hand}-handed · Grown-ups only`} onBack={() => setConfirm('leave')} />
      <div ref={pageRef} className="absolute inset-x-0 bottom-0 top-[184px] flex flex-col gap-[18px] overflow-y-auto px-7 pb-10 pt-[6px]">
        {p.demo && (
          <div className="rounded-2xl border-[3px] border-concern bg-concern-tint px-4 py-2 text-[18px] font-bold text-concern-ink">
            Demo mode: {name}'s samples were not read by the AI. Ratings marked “Example” are illustrative only and the task observations show pen measurements only. Sign in for a real screening.
          </div>
        )}
        {p.aiMissing && (
          <div className="flex items-center gap-3 rounded-2xl border-[3px] border-watch bg-watch-tint px-4 py-3 text-[18px] font-bold text-watch-ink">
            <div className="flex-1">
              {p.aiStatus === 'running' ? 'The AI reading of the samples is still in progress. This page updates automatically when it is ready.' : 'The AI reading of the samples did not complete.'}
            </div>
            {p.aiStatus !== 'running' && (
              <button data-pdf-skip onClick={p.onRetryAi} className="h-12 rounded-[24px] bg-pink px-5 text-[18px] font-bold text-white">Try AI review again</button>
            )}
          </div>
        )}

        {/* overall score */}
        <div className="flex animate-pop items-center gap-[26px] rounded-[32px] px-7 py-6 shadow-[0_8px_24px_rgba(168,42,89,0.10)]" style={{ background: `linear-gradient(135deg,#fff 0%,${O.tint} 100%)` }}>
          <Ring size={160} r={70} stroke={16} color={O.dot} track="#fff" pct={score ?? 0}>
            <div className="text-[48px] font-bold" style={{ color: O.ink }}>{score ?? '–'}</div>
            <div className="mt-1 text-[16px]">out of 100</div>
          </Ring>
          <div className="flex flex-1 flex-col gap-2">
            <div className="text-[36px] font-bold leading-[1.1]" style={{ color: O.ink }}>{ov.title}</div>
            <div className="text-[20px] leading-[1.4]">{ov.text}</div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-[14px]">
          {counts.map((c, i) => (
            <div key={c.l} className={`${card} flex animate-fade-up items-center gap-[14px] rounded-[26px] px-[18px] py-[14px]`} style={{ animationDelay: `${0.1 + i * 0.08}s` }}>
              <div className="flex h-[46px] w-[46px] items-center justify-center rounded-full text-[26px] font-bold text-[#201a10]" style={{ background: LV[c.l].dot }}>{c.n}</div>
              <div className="text-[19px] font-bold leading-[1.2]">{c.t}</div>
            </div>
          ))}
        </div>

        {/* assessment */}
        {/* how the total is worked out */}
        <div className={`${card} flex animate-fade-up flex-col gap-3 px-[22px] py-5`} style={{ animationDelay: '.25s' }}>
          <div className="text-[21px] font-bold">How the total score is worked out</div>
          <div className="text-[15px] leading-[1.4] text-ink">Each task is scored out of 100 from the handwriting features it assesses. The total is the sum of each task score multiplied by that task's weighting.</div>
          <div className="grid grid-cols-[minmax(0,1fr)_80px_90px_80px] items-center gap-x-3 gap-y-2 text-[17px]">
            <div className="text-[14px] font-bold text-ink">Task</div>
            <div className="text-right text-[14px] font-bold text-ink">Score</div>
            <div className="text-right text-[14px] font-bold text-ink">Counts</div>
            <div className="text-right text-[14px] font-bold text-ink">Points</div>
            {sc.tasks.map((t) => {
              const def = p.tasks.find((d) => d.id === t.taskId)!
              const TL = LV[t.score === null ? 'n' : levelOf(t.score)]
              return (
                <div key={t.taskId} className="contents">
                  <div className="font-bold">{def.label}</div>
                  <div className="text-right font-bold" style={{ color: TL.ink }}>{t.score ?? '–'}</div>
                  <div className="text-right">× {pct(t.weight)}</div>
                  <div className="text-right font-bold">{t.score === null ? '–' : (t.score * t.weight).toFixed(1)}</div>
                </div>
              )
            })}
            <div className="col-span-3 border-t-2 border-[#F6E3F9] pt-2 font-bold">Total score</div>
            <div className="border-t-2 border-[#F6E3F9] pt-2 text-right text-[20px] font-bold" style={{ color: O.ink }}>{score ?? '–'}</div>
          </div>
          <div className="text-[14px] leading-[1.4] text-ink">
            75–100 Within range · 45–74 Monitor · 0–44 Concern.
            {ov.l !== 'n' && score !== null && levelOf(score) !== ov.l && ' The outcome is more cautious than the total because individual skills of concern are not averaged away.'}
          </div>
        </div>

        <div className={h2}>Screening outcome</div>
        <div className={`${card} flex animate-fade-up flex-col gap-4 px-[22px] py-5`} style={{ animationDelay: '.3s' }}>
          <div className="flex items-center gap-4 rounded-[22px] px-[18px] py-4" style={{ background: A.tint }}>
            <div className="flex h-[58px] w-[58px] flex-none items-center justify-center rounded-full text-[30px] font-bold text-[#201a10]" style={{ background: A.dot }}>{A.sym}</div>
            <div className="flex flex-col gap-1">
              <div className="text-[15px] font-bold uppercase tracking-[.04em]" style={{ color: A.ink }}>{asmt.risk}</div>
              <div className="text-[23px] font-bold leading-[1.2]">{asmt.referral}</div>
              <div className="text-[17px] leading-[1.4]">{asmt.nextSteps}</div>
            </div>
          </div>
          <div className="flex flex-col gap-3">
            {asmt.groups.map((g) => (
              <div key={g.title} className="grid grid-cols-[minmax(0,1fr)_150px_56px] items-center gap-[14px]">
                <div className="flex flex-col"><div className="text-[18px] font-bold">{g.title}</div><div className="text-[14px] text-ink">{g.sub}</div></div>
                <div className="h-[14px] overflow-hidden rounded-[7px] bg-[#F6E3F9]">
                  <div className="h-full rounded-[7px] transition-[width] duration-1000" style={{ width: `${g.score ?? 0}%`, background: LV[g.l].dot }} />
                </div>
                <div className="text-right text-[20px] font-bold" style={{ color: LV[g.l].ink }}>{g.score ?? '–'}</div>
              </div>
            ))}
          </div>
          {asmt.flags.length > 0 && (
            <div className="flex flex-col gap-2 border-t-2 border-[#F6E3F9] pt-3">
              <div className="text-[17px] font-bold">Areas flagged</div>
              <div className="flex flex-wrap gap-2">
                {asmt.flags.map((f) => (
                  <div key={f.title} className="rounded-2xl px-[14px] py-[5px] text-[15px] font-bold" style={{ background: LV[f.l].tint, color: LV[f.l].ink }}>{LV[f.l].sym} {f.short}</div>
                ))}
              </div>
            </div>
          )}
          <div className="text-[14px] leading-[1.4] text-ink">Screening outcome only, based on four short tasks. It cannot diagnose a specific learning difficulty or developmental coordination disorder; that requires assessment by a qualified professional.</div>
        </div>

        {/* skills */}
        <div className={h2}>Skill profile</div>
        <div className="grid grid-cols-2 gap-[14px]">
          {cards.map((k, ci) => {
            const L = LV[k.l]
            return (
              <div key={k.title} className={`${card} flex animate-fade-up items-center gap-4 p-[18px]`} style={{ animationDelay: `${0.15 + ci * 0.07}s` }}>
                <Ring size={92} r={34} stroke={11} color={L.dot} track={L.tint} pct={k.score ?? 0}>
                  <div className="text-[26px] font-bold" style={{ color: L.ink }}>{k.score ?? '–'}</div>
                </Ring>
                <div className="flex min-w-0 flex-col gap-[6px]">
                  <div className="text-[18px] font-bold leading-[1.2]">{k.title}</div>
                  <div className="self-start rounded-xl px-[10px] py-[2px] text-[14px] font-bold" style={{ background: L.tint, color: L.ink }}>{L.sym} {L.rate}</div>
                  <div className="text-[15px] leading-[1.35]">{k.line}</div>
                  <div className="text-[13px] text-ink">{srcLabel(k.src)}{k.weight > 0 && ` · counts ${pct(k.weight)} of the total`}</div>
                </div>
              </div>
            )
          })}
        </div>
        <div className="flex flex-wrap gap-x-[22px] gap-y-1 text-[15px] text-ink">
          <span>Ring = skill score out of 100</span>
          {(['g', 'a', 'r'] as Lv[]).map((l) => <span key={l}><span style={{ color: LV[l].dot }}>{LV[l].sym}</span> {LV[l].rate}</span>)}
        </div>

        {/* task by task */}
        <div className={h2}>Task observations</div>
        <div className="flex flex-col gap-[14px]">
          {details.map((d, di) => {
            const ts = sc.tasks.find((t) => t.taskId === d.r.taskId)
            const L = LV[ts?.score != null ? levelOf(ts.score) : d.l]
            const boxes = d.def.id === 'tracing' ? [] : highlights(d.r.strokes, d.r.width, d.r.height)
            return (
              <div key={d.r.taskId} className={`${card} animate-fade-up p-4`} style={{ animationDelay: `${0.3 + di * 0.1}s` }}>
                <div className="mb-3 flex items-center gap-3">
                  <div className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-pink text-[20px] font-bold text-white">{d.n}</div>
                  <div className="flex-1">
                    <div className="text-[21px] font-bold leading-tight">{d.def.label}</div>
                    <div className="text-[15px] leading-tight text-ink">{d.asked}</div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <div className="flex items-center gap-2 rounded-[20px] px-[14px] py-1 text-[17px] font-bold" style={{ background: L.tint, color: L.ink }}><span>{L.sym}</span>{L.rate}</div>
                    {ts?.score != null && <div className="text-[15px] font-bold" style={{ color: L.ink }}>{ts.score}/100 · counts {pct(ts.weight)}</div>}
                  </div>
                </div>
                <div className="flex gap-4">
                  <div className="w-[290px] flex-none">
                    <div className="relative overflow-hidden rounded-[14px] bg-[#FFFDFB] shadow-[inset_0_0_0_2px_#F0DDF5]" style={{ aspectRatio: `${d.r.width} / ${d.r.height}` }}>
                      <img src={d.r.url} alt={`${d.def.label} sample`} className="absolute inset-0 h-full w-full" />
                      {boxes.map((b, i) => (
                        <div key={i} className="absolute box-border rounded-lg border-[3px]" style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%`, borderColor: b.c }} />
                      ))}
                    </div>
                    <div className="mt-1 text-[14px] leading-tight text-ink">{caption(d.r.taskId, boxes, d.r.trace, d.def.shape)}</div>
                    {ts && ts.traits.length > 0 && (
                      <div className="mt-3 flex flex-col gap-[6px] rounded-[14px] bg-[#FFF6FA] p-3">
                        <div className="text-[15px] font-bold">Task score {ts.score}/100</div>
                        {ts.traits.slice().sort((a, b) => b.weight - a.weight).map((t) => {
                          const TL = LV[levelOf(t.score)]
                          return (
                            <div key={t.key} className="flex flex-col">
                              <div className="flex items-center gap-2 text-[14px]">
                                <span className="flex-1 font-bold">{SKILL_NAME[t.key]}</span>
                                <span className="text-ink">{pct(t.weight)}</span>
                                <span className="w-8 text-right font-bold" style={{ color: TL.ink }}>{t.score}</span>
                              </div>
                              <div className="h-[6px] overflow-hidden rounded-[3px] bg-[#F6E3F9]"><div className="h-full rounded-[3px]" style={{ width: `${t.score}%`, background: TL.dot }} /></div>
                              <div className="text-[12px] leading-tight text-ink">{t.note}</div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <div className="text-[17px] font-bold leading-snug">{d.headline}</div>
                    {d.facts && <div className="self-start rounded-xl px-3 py-1 text-[16px] font-bold" style={{ background: L.tint, color: L.ink }}>{d.facts}</div>}
                    {d.letters && (
                      <div className="flex flex-col gap-1">
                        <div className="flex flex-wrap gap-[5px]">
                          {d.letters.tiles.map((t, i) => {
                            const st = TILE[t.state]
                            return (
                              <div key={i} title={st.label} className="relative flex h-[30px] w-[26px] items-center justify-center rounded-md font-hand text-[20px] leading-none"
                                style={{ background: st.bg, color: st.ink, border: `2px solid ${st.bd}`, textDecoration: t.state === 'missing' ? 'line-through' : 'none' }}>
                                {t.ch}
                                {st.mark && <span className="absolute -right-1 -top-2 text-[11px] font-bold">{st.mark}</span>}
                              </div>
                            )
                          })}
                        </div>
                        <div className="flex flex-wrap gap-x-3 text-[12px] text-ink">
                          {(['ok', 'missing', 'flipped', 'misshapen'] as TileState[]).map((k) => <span key={k}><span style={{ color: TILE[k].bd }}>■</span> {TILE[k].label}</span>)}
                        </div>
                        <div className="text-[14px] text-ink">AI reading: <span className="font-hand text-[19px] text-[#1d1a2b]">{d.letters.read.join(' ') || '–'}</span></div>
                      </div>
                    )}
                    {d.copy && (
                      <div className="flex flex-col gap-1">
                        <div className="rounded-xl bg-[#FFF6FA] px-3 py-1 text-[15px]"><span className="text-ink">Child's copy: </span><span className="font-hand text-[21px]">“{d.written}”</span></div>
                        {d.copy.mode === 'words' && <div className="flex flex-wrap gap-[6px]">
                          {d.copy.ops.map((o, i) => (
                            <div key={i} className="rounded-xl px-[10px] py-[3px] text-[14px] font-bold" style={WORD_STYLE[o.kind]}>
                              {o.kind === 'ok' ? `✓ ${o.expected}` : o.kind === 'reversal' ? `↺ ${o.expected} → ${o.written}` : o.kind === 'wrong' ? `✗ ${o.expected} → ${o.written}` : o.kind === 'missing' ? `✗ ${o.expected} (omitted)` : `+ ${o.written} (added)`}
                            </div>
                          ))}
                        </div>}
                      </div>
                    )}
                    {d.dictation && (
                      <div className="flex flex-wrap gap-[6px]">
                        {d.dictation.words.map((w, i) => (
                          <div key={i} className="rounded-xl px-[10px] py-[3px] text-[14px] font-bold" style={WORD_STYLE[w.status]}>
                            {w.status === 'ok' ? `✓ ${w.expected}` : w.status === 'reversal' ? `↺ ${w.expected} → ${w.written}` : `✗ ${w.expected} → ${w.written || '(not written)'}`}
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
                            <span><span className="font-bold">{x.kind.charAt(0).toUpperCase() + x.kind.slice(1)}:</span> {x.text}{x.src !== 'ai' && <span className="ml-1 text-[12px] text-ink">({x.src === 'pen' ? 'measured' : x.src === 'both' ? 'AI + measured' : 'checked'})</span>}</span>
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
            <div className={h2}>Recommendations</div>
            <div className="grid grid-cols-1 gap-[14px]">
              {p.ai.tips.map((t, i) => (
                <div key={i} style={{ animationDelay: `${0.2 + i * 0.12}s` }} className={`${card} flex animate-fade-up gap-4 px-[22px] py-[18px]`}>
                  <div className="flex h-[42px] w-[42px] flex-none items-center justify-center rounded-full bg-pink text-[22px] font-bold text-white">{i + 1}</div>
                  <div className="flex flex-col gap-[6px]"><div className="text-[19px] font-bold">{t.title}</div><div className="text-[17px] leading-[1.4]">{t.detail}</div></div>
                </div>
              ))}
            </div>
          </>
        )}

        <div className={h2}>About this screening</div>
        <div className={`${card} flex flex-col gap-3 px-[22px] py-5 text-[16px] leading-[1.45]`}>
          <div><span className="font-bold">What was assessed. </span>Four short tasks: the lowercase alphabet from memory (letter recall and formation), copying a sentence (copying accuracy, spacing and speed), dictation of five words (spelling and writing without a model) and tracing a shape (visual-motor control).</div>
          <div><span className="font-bold">How it was scored. </span>Letters and words are checked against the expected answers. Letter sizing, baseline alignment, spacing, line quality, pen pressure and speed are measured from the stylus data, and letter formation, sizing and spacing also include an AI rating of the samples. The features follow those used in standardised handwriting assessments (such as the quality criteria of the BHK and the speed tasks of the DASH), but these scores are not standardised and cannot be compared with those tests.</div>
          <div><span className="font-bold">Interpreting the results. </span>Letter reversals are common until about age 7 to 8 and are only treated as a concern after that. Speed is compared with published copying-speed guidance for the child's age. A single area to monitor is common and is not in itself a cause for concern.</div>
          <div><span className="font-bold">Limitations. </span>This is one short sample on a tablet; performance varies with fatigue, attention and familiarity with the stylus. Handwriting difficulties can have several causes, including fine-motor or coordination difficulties (such as developmental coordination disorder), visual-motor integration, attention, or spelling and language difficulties. Identifying the cause requires assessment by a qualified professional.</div>
        </div>

        <div data-pdf-skip className="mt-2 grid grid-cols-3 gap-3">
          <button onClick={save} disabled={saving || p.saved || !p.canSave} className="flex h-[62px] items-center justify-center rounded-[30px] bg-[rgba(217,22,86,0.8)] px-3 text-[21px] font-bold text-white shadow-[0_4px_4px_rgba(0,0,0,.25)] disabled:opacity-50">{p.saved ? 'Saved ✓' : saving ? 'Saving…' : 'Save report'}</button>
          <button onClick={pdf} className="flex h-[62px] items-center justify-center rounded-[30px] border-[3px] border-pink bg-white px-3 text-[21px] font-bold text-pink-dark">Share as PDF</button>
          <button onClick={() => setConfirm('retake')} className="flex h-[62px] items-center justify-center rounded-[30px] border-[3px] border-[#CFC2D6] bg-white px-3 text-[21px] font-bold">Retake test</button>
        </div>
        {msg && <div data-pdf-skip className="text-[19px] font-bold">{msg}</div>}
        {!p.canSave && !p.saved && <div data-pdf-skip className="text-[17px] text-ink">{p.demo ? 'Demo mode: nothing is stored.' : 'Nothing to save yet.'}</div>}
        {p.saved && <button data-pdf-skip className="self-start text-[18px] font-bold text-concern-ink underline" onClick={() => setConfirm('delete')}>Delete this child's data</button>}
        <div className="border-t-2 border-[#EECBF4] pt-3 text-[17px] leading-[1.5] text-ink">
          This is a screening, not a diagnostic assessment. It does not diagnose dysgraphia (specific learning disorder with impairment in written expression), dyslexia or developmental coordination disorder. Results should be interpreted by a qualified professional alongside the child's everyday classroom writing.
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
