import { useEffect, useState } from 'react'
import type { ChildInfo } from '../types'
import { Banner } from '../components/Banner'
import { Modal, btnGhost, btnPrimary } from '../components/Modal'
import { deleteChildData, listChildren, type ChildRow } from '../lib/db'

interface Props {
  child: ChildInfo
  setChild: (c: ChildInfo) => void
  demo: boolean
  allowAny: boolean
  setAllowAny: (v: boolean) => void
  onStart: () => void
  onUseSaved: (row: ChildRow) => void
  onSignOut: () => void
}

export function SetupScreen({ child, setChild, demo, allowAny, setAllowAny, onStart, onUseSaved, onSignOut }: Props) {
  const [showSaved, setShowSaved] = useState(false)
  const valid = child.firstName.trim().length > 0 && child.age >= 6 && child.consent
  const nm = child.firstName.trim() || 'your child'
  const pill = 'rounded-full border-[3px] border-[#EECBF4] bg-white px-5 py-1 text-[18px] font-bold text-pink-dark'

  return (
    <div className="absolute inset-0">
      <Banner title="Let's set up the test" sub="For the grown-up" />
      <div className="absolute inset-x-0 top-[182px] flex justify-center gap-3">
        {!demo && <button className={pill} onClick={() => setShowSaved(true)}>Saved children</button>}
        <button className={pill} onClick={onSignOut}>{demo ? 'Exit demo' : 'Sign out'}</button>
      </div>

      <div className="absolute inset-x-[23px] top-[228px] flex flex-col gap-5 rounded-[25px] bg-[#EECBF4] p-7">
        <label className="flex flex-col gap-2">
          <span className="text-[21px] font-bold">Child's first name</span>
          <input
            value={child.firstName}
            onChange={(e) => setChild({ ...child, firstName: e.target.value.slice(0, 30) })}
            placeholder="First name only"
            autoComplete="off"
            className="h-[76px] rounded-[22px] border-[3px] border-pink bg-white px-6 text-[34px] outline-none"
          />
        </label>

        <div className="flex flex-col gap-2">
          <span className="text-[21px] font-bold">Age</span>
          <div className="flex justify-between">
            {[6, 7, 8, 9, 10, 11, 12].map((n) => (
              <button key={n} onClick={() => setChild({ ...child, age: n })} aria-pressed={child.age === n}
                className={`h-[78px] w-[78px] rounded-[22px] border-[3px] text-[30px] font-bold ${child.age === n ? 'border-pink bg-pink text-white' : 'border-white bg-white text-ink'}`}>{n}</button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-[21px] font-bold">Writing hand</span>
          <div className="flex gap-4">
            {(['left', 'right'] as const).map((h) => (
              <button key={h} onClick={() => setChild({ ...child, hand: h })} aria-pressed={child.hand === h}
                className={`flex h-[84px] flex-1 items-center gap-4 rounded-[22px] border-[3px] px-[22px] text-[26px] font-bold ${child.hand === h ? 'border-pink bg-pink-pale' : 'border-white bg-white'}`}>
                <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full border-[3px] border-pink">
                  <span className={`h-4 w-4 rounded-full ${child.hand === h ? 'bg-pink' : 'bg-transparent'}`} />
                </span>
                {h === 'left' ? 'Left hand' : 'Right hand'}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={() => setChild({ ...child, consent: !child.consent })}
          role="checkbox"
          aria-checked={child.consent}
          className="flex items-start gap-4 rounded-[22px] bg-white p-4 text-left text-[18px] leading-snug"
        >
          <span className={`mt-[2px] flex h-10 w-10 flex-none items-center justify-center rounded-lg border-[3px] border-pink text-[28px] font-bold ${child.consent ? 'bg-pink text-white' : 'bg-white text-transparent'}`}>✓</span>
          <span>I am {nm}'s parent, carer or teacher and I agree to ScribbleSense using their writing samples for this screening. Only first name, age and writing are stored; the name is never sent to the AI.</span>
        </button>

        <div className="rounded-[22px] bg-white p-4 text-[18px] leading-snug">
          About 10 minutes. Warm-up, letters, copying, dictation and tracing. Pencil recommended; {nm} can rest their hand on the screen.
        </div>
        <label className="flex items-center gap-3 rounded-[22px] bg-white p-4 text-[18px] leading-snug">
          <input type="checkbox" checked={allowAny} onChange={(e) => setAllowAny(e.target.checked)} className="h-7 w-7 flex-none accent-[#E14578]" />
          <span>Also allow finger and mouse. Off by default: the pencil gives the best results, and touch gives no pressure data.</span>
        </label>
      </div>

      <button
        disabled={!valid}
        onClick={onStart}
        className="absolute left-[232px] top-[1108px] flex h-[65px] w-[370px] items-center justify-center rounded-[30px] bg-[rgba(217,22,86,0.8)] text-[24px] font-bold text-white shadow-[0_4px_4px_rgba(0,0,0,.25)] disabled:opacity-40"
      >
        Continue
      </button>
      <div className="absolute inset-x-0 top-[1086px] text-center text-[16px] text-ink">A screening tool, not a diagnosis.</div>

      {showSaved && <SavedChildren onClose={() => setShowSaved(false)} onUse={(r) => { setShowSaved(false); onUseSaved(r) }} />}
    </div>
  )
}

function SavedChildren({ onClose, onUse }: { onClose: () => void; onUse: (r: ChildRow) => void }) {
  const [rows, setRows] = useState<ChildRow[] | null>(null)
  const [err, setErr] = useState('')
  const [del, setDel] = useState<ChildRow | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => { listChildren().then(setRows).catch(() => setErr('Could not load saved children.')) }, [])

  async function confirmDelete() {
    if (!del) return
    setBusy(true)
    try {
      await deleteChildData(del.id)
      setRows((r) => (r ?? []).filter((x) => x.id !== del.id))
      setDel(null)
    } catch { setErr('Could not delete. Please try again.') }
    setBusy(false)
  }

  if (del) {
    return (
      <Modal title={`Delete ${del.first_name}'s data?`} actions={<>
        <button className={btnGhost} onClick={() => setDel(null)}>Cancel</button>
        <button className={btnPrimary} disabled={busy} onClick={confirmDelete}>{busy ? 'Deleting…' : 'Delete everything'}</button>
      </>}>This permanently removes the child's details, all writing images, measurements and results. It cannot be undone.</Modal>
    )
  }
  return (
    <Modal title="Saved children" actions={<button className={btnGhost} onClick={onClose}>Close</button>}>
      {err && <div className="mb-3 text-concern-ink">{err}</div>}
      {rows === null && !err && 'Loading…'}
      {rows?.length === 0 && 'Nobody saved yet.'}
      <div className="flex max-h-[420px] flex-col gap-3 overflow-auto">
        {rows?.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-[20px] border-[3px] border-[#EECBF4] p-3">
            <div className="flex-1 text-[24px] font-bold">{r.first_name}<span className="ml-3 text-[18px] font-normal">age {r.age} · {r.writing_hand}-handed</span></div>
            <button className="rounded-full border-[3px] border-pink px-5 py-1 text-[18px] font-bold text-pink-dark" onClick={() => onUse(r)}>Test again</button>
            <button className="rounded-full border-[3px] border-concern px-5 py-1 text-[18px] font-bold text-concern-ink" onClick={() => setDel(r)}>Delete data</button>
          </div>
        ))}
      </div>
    </Modal>
  )
}
