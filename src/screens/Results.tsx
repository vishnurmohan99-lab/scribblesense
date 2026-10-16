import { useState } from 'react'
import { LEVEL_STYLE, OVERALL_STYLE, SKILLS } from '../lib/skills'
import { TASKS } from '../lib/tasks'
import { downloadPdf } from '../lib/pdf'
import { Modal, btnGhost, btnOutline, btnPrimary } from '../components/Modal'
import type { AggregateMetrics } from '../lib/metrics'
import type { AiAssessment, ChildInfo, OverallLevel, TaskResult } from '../types'

interface Props {
  child: ChildInfo
  ai: AiAssessment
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

const ORDER: OverallLevel[] = ['Typical', 'Some areas to watch', 'Recommend specialist review']
const fmtDur = (s: number) => `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')} s`

export function ResultsScreen(p: Props) {
  const [page, setPage] = useState<1 | 2>(1)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [confirmDel, setConfirmDel] = useState(false)
  const [confirmRetake, setConfirmRetake] = useState(false)
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  const o = OVERALL_STYLE[p.ai.overall.level]
  const samples = p.results.filter((r) => r.url && !r.skipped)

  async function save() {
    setSaving(true); setMsg('')
    try { await p.onSave(); setMsg('Saved to your account.') } catch { setMsg("Couldn't save. Please try again.") }
    setSaving(false)
  }
  async function pdf() {
    try {
      await downloadPdf({
        child: p.child, dateLabel: date, durationLabel: fmtDur(p.durationSec), ai: p.ai, agg: p.agg, demo: p.demo,
        samples: samples.map((r) => ({
          title: TASKS.find((t) => t.id === r.taskId)!.label, blob: r.blob!, note: p.ai.sampleNotes?.[r.taskId],
        })),
      })
    } catch { setMsg("Couldn't make the PDF. Please try again.") }
  }

  const a = p.agg
  const chips = [
    ['Writing time', `${Math.round(a.writingTimeSec)} s`],
    ['Letters/min (est.)', a.lettersPerMinute != null ? String(a.lettersPerMinute) : 'n/a'],
    ['Pauses ≥2 s', `${a.pauseCount} (${a.longPauseCount} over 5 s)`],
    ['Pressure', a.pressureSupported ? `${Math.round(a.avgPressure * 100)}% ±${Math.round(a.pressureVariation * 100)}` : 'not reported'],
    ['Steadiness', `${a.steadiness}/100`],
  ]

  return (
    <div className="absolute inset-0 flex flex-col gap-[14px] px-10 pb-[22px] pt-[24px]">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-1">
          <div className="text-[30px] font-semibold">Results for {p.child.firstName}</div>
          <div className="text-[17px] text-muted">Age {p.child.age} · {p.child.hand}-handed · {date} · {fmtDur(p.durationSec)}</div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex rounded-full border-[3px] border-line bg-white p-1 text-[18px] font-semibold">
            {([1, 2] as const).map((n) => (
              <button key={n} onClick={() => setPage(n)} className={`rounded-full px-5 py-1 ${page === n ? 'bg-pink text-white' : 'text-ink'}`}>{n === 1 ? 'Summary' : 'Samples & tips'}</button>
            ))}
          </div>
          <div className="rounded-full border-[3px] border-line bg-white px-5 py-2 text-[18px] font-medium">Grown-ups only</div>
        </div>
      </div>

      {p.demo && (
        <div className="-mt-2 rounded-xl border-[3px] border-concern bg-concern-tint px-4 py-1 text-[16px] font-semibold text-concern-ink">
          Demo mode: example results, not based on {p.child.firstName}'s writing.
        </div>
      )}

      {page === 1 ? (
        <>
          <div className={`flex items-center gap-7 rounded-[30px] border-[3px] px-6 py-3 ${o.box}`}>
            <div className={`flex h-[60px] w-[60px] flex-none items-center justify-center rounded-full text-[32px] font-bold ${o.mark}`}>{p.ai.overall.level === 'Typical' ? '✓' : '!'}</div>
            <div className="flex flex-1 flex-col gap-[6px]">
              <div className={`text-[34px] font-bold leading-[1.1] ${o.title}`}>{p.ai.overall.level}</div>
              <div className="text-[17px] leading-[1.3]">{p.ai.overall.summary}</div>
            </div>
            <div className="flex flex-none flex-col gap-2 text-[16px] font-medium">
              {ORDER.map((l) => (
                <div key={l} className={`rounded-[20px] px-[14px] py-[6px] ${l === p.ai.overall.level ? OVERALL_STYLE[l].pill + ' font-semibold' : 'bg-white text-muted'}`}>{l}</div>
              ))}
            </div>
          </div>

          <div className="flex gap-2 text-[16px]">
            {chips.map(([k, v]) => (
              <div key={k} className="flex flex-1 items-baseline justify-between gap-2 rounded-2xl bg-cream px-3 py-1 text-[14px]"><span className="text-muted">{k}</span><span className="text-[16px] font-semibold">{v}</span></div>
            ))}
          </div>

          <div className="grid min-h-0 flex-1 grid-cols-4 grid-rows-2 gap-3 overflow-hidden">
            {SKILLS.map((s) => {
              const r = p.ai[s.key]
              const L = LEVEL_STYLE[r.level]
              return (
                <div key={s.key} className={`flex flex-col gap-2 overflow-hidden rounded-[22px] border-[3px] border-t-[8px] border-line bg-white px-4 py-3 ${L.bar}`}>
                  <div className="flex items-center gap-3">
                    <div className={`flex h-10 w-10 flex-none items-center justify-center rounded-full font-bold ${L.tint} ${L.ink}`} style={{ fontSize: s.gs }}>{s.glyph}</div>
                    <div className="text-[17px] font-semibold leading-tight">{s.title}</div>
                  </div>
                  <div className={`flex items-center gap-2 self-start rounded-[20px] px-3 py-[2px] text-[15px] font-semibold ${L.tint} ${L.ink}`}><span>{L.sym}</span>{L.word}</div>
                  <div className="text-[15px] leading-[1.3]">{r.explanation}</div>
                </div>
              )
            })}
            <div className="flex flex-col justify-center gap-2 rounded-[22px] bg-cream px-4 py-3 text-[16px]">
              <div className="text-[19px] font-semibold">How to read</div>
              <div className="flex items-center gap-[10px]"><span className="text-[20px] text-good">●</span>On track</div>
              <div className="flex items-center gap-[10px]"><span className="text-[20px] text-watch">▲</span>Watch</div>
              <div className="flex items-center gap-[10px]"><span className="text-[20px] text-concern">■</span>Review</div>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="text-[28px] font-semibold">Writing samples</div>
          <div className="grid grid-cols-4 gap-4">
            {samples.map((r) => {
              const t = TASKS.find((x) => x.id === r.taskId)!
              return (
                <div key={r.taskId} className="flex flex-col gap-2 rounded-[24px] border-[3px] border-line bg-white p-[14px]">
                  <div className="h-[150px] overflow-hidden rounded-[14px] bg-white">
                    <img src={r.url!} alt={`${t.label} sample`} className="h-full w-full object-contain" />
                  </div>
                  <div className="text-[17px] font-semibold leading-none">{t.label}</div>
                  <div className="min-h-[40px] text-[15px] leading-tight text-muted">{p.ai.sampleNotes?.[r.taskId] ?? ''}</div>
                </div>
              )
            })}
          </div>
          <div className="text-[28px] font-semibold">Practice ideas</div>
          <div className="grid min-h-0 flex-1 grid-cols-3 gap-4">
            {p.ai.tips.map((t, i) => (
              <div key={i} className="flex gap-3 overflow-hidden rounded-[22px] border-[3px] border-line bg-white px-4 py-3">
                <div className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-pink text-[22px] font-semibold text-white">{i + 1}</div>
                <div className="flex flex-col gap-[6px]"><div className="text-[18px] font-semibold">{t.title}</div><div className="text-[16px] leading-[1.3]">{t.detail}</div></div>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="flex items-center gap-4">
        <button className={btnPrimary} onClick={save} disabled={saving || p.saved || !p.canSave}>{p.saved ? 'Saved ✓' : saving ? 'Saving…' : 'Save report'}</button>
        <button className={btnOutline} onClick={pdf}>Download PDF</button>
        <button className={btnGhost} onClick={() => setConfirmRetake(true)}>Retake test</button>
        {p.saved && <button className="text-[18px] text-concern-ink underline" onClick={() => setConfirmDel(true)}>Delete this child's data</button>}
        <div className="ml-auto max-w-[340px] text-right text-[17px] leading-tight text-muted">
          {msg && <div className="mb-1 font-semibold text-ink">{msg}</div>}
          {!p.canSave && !p.saved && <div className="mb-1">Demo mode: nothing is stored.</div>}
          This is a screening tool, not a medical diagnosis.
        </div>
      </div>

      {confirmRetake && (
        <Modal title="Retake the test?" actions={<>
          <button className={btnGhost} onClick={() => setConfirmRetake(false)}>Cancel</button>
          <button className={btnPrimary} onClick={p.onRetake}>Retake</button>
        </>}>{p.saved ? 'Your saved report stays. ' : 'This report has not been saved and will be lost. '}The child will start again from the warm-up.</Modal>
      )}
      {confirmDel && (
        <Modal title={`Delete ${p.child.firstName}'s data?`} actions={<>
          <button className={btnGhost} onClick={() => setConfirmDel(false)}>Cancel</button>
          <button className={btnPrimary} onClick={async () => { try { await p.onDeleteData() } catch { setMsg("Couldn't delete. Please try again."); setConfirmDel(false) } }}>Delete everything</button>
        </>}>This permanently removes the child's details, all writing images, measurements and results from your account. It cannot be undone.</Modal>
      )}
    </div>
  )
}
