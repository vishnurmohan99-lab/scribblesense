import { useEffect, useState } from 'react'
import type { ChildInfo } from '../types'
import { Arrow } from '../components/Icons'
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

const STEPS = ['Warm-up tracing', 'Alphabet and numbers', 'Copy a sentence', 'Listen and write words', 'Copy shapes', 'Free writing', 'Fast writing']

export function SetupScreen({ child, setChild, demo, allowAny, setAllowAny, onStart, onUseSaved, onSignOut }: Props) {
  const [showSaved, setShowSaved] = useState(false)
  const valid = child.firstName.trim().length > 0 && child.age >= 6 && child.consent
  const nm = child.firstName.trim() || 'your child'

  return (
    <div className="absolute inset-0 flex gap-12 px-14 pb-12 pt-14">
      <div className="absolute right-6 top-4 z-10 flex gap-3 text-[18px]">
        {!demo && <button className="rounded-full border-[3px] border-line bg-white px-5 py-1 text-muted" onClick={() => setShowSaved(true)}>Saved children</button>}
        <button className="rounded-full border-[3px] border-line bg-white px-5 py-1 text-muted" onClick={onSignOut}>{demo ? 'Exit demo' : 'Sign out'}</button>
      </div>

      <div className="flex flex-1 flex-col gap-[18px]">
        <div className="text-[16px] font-semibold tracking-[2px] text-pink">FOR THE GROWN-UP</div>
        <div className="text-[50px] font-semibold leading-[1.1]">Let's set up the test</div>

        <label className="flex flex-col gap-[10px]">
          <span className="text-[20px] font-medium">Child's first name</span>
          <input
            value={child.firstName}
            onChange={(e) => setChild({ ...child, firstName: e.target.value.slice(0, 30) })}
            placeholder="First name only"
            autoComplete="off"
            className="h-[76px] rounded-[22px] border-[3px] border-pink bg-white px-6 text-[34px] shadow-[0_0_0_6px_#F8C6D8] outline-none"
          />
        </label>

        <div className="flex flex-col gap-[10px]">
          <span className="text-[20px] font-medium">Age</span>
          <div className="flex gap-3">
            {[6, 7, 8, 9, 10, 11, 12].map((n) => (
              <button key={n} onClick={() => setChild({ ...child, age: n })} aria-pressed={child.age === n}
                className={`h-[72px] w-[72px] rounded-[22px] border-[3px] text-[30px] font-semibold ${child.age === n ? 'border-pink bg-pink text-white' : 'border-line bg-white text-ink'}`}>{n}</button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-[10px]">
          <span className="text-[20px] font-medium">Writing hand</span>
          <div className="flex gap-4">
            {(['left', 'right'] as const).map((h) => (
              <button key={h} onClick={() => setChild({ ...child, hand: h })} aria-pressed={child.hand === h}
                className={`flex h-[84px] flex-1 items-center gap-4 rounded-[22px] border-[3px] px-[22px] text-[26px] font-medium ${child.hand === h ? 'border-pink bg-pink-pale' : 'border-line bg-white'}`}>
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
          className="flex items-start gap-4 rounded-[22px] border-[3px] border-line bg-white p-4 text-left text-[18px] leading-snug"
        >
          <span className={`mt-[2px] flex h-9 w-9 flex-none items-center justify-center rounded-lg border-[3px] border-pink text-[26px] font-bold ${child.consent ? 'bg-pink text-white' : 'bg-white text-transparent'}`}>✓</span>
          <span>I am {nm}'s parent, carer or teacher and I agree to ScribbleSense using their writing samples for this screening. Only first name, age and writing are stored; the name is never sent to the AI.</span>
        </button>
        {demo && (
          <label className="flex items-center gap-3 text-[16px] text-muted">
            <input type="checkbox" checked={allowAny} onChange={(e) => setAllowAny(e.target.checked)} className="h-5 w-5" />
            Testing only: allow finger or mouse (real tests accept the pencil only)
          </label>
        )}
      </div>

      <div className="flex w-[430px] flex-none flex-col gap-3 rounded-[34px] border-[3px] border-line bg-white px-9 py-7">
        <div className="text-[26px] font-semibold">What {nm === 'your child' ? 'your child' : nm} will do</div>
        <div className="flex flex-col gap-[7px]">
          {STEPS.map((s, i) => (
            <div key={s} className="flex items-center gap-4 text-[20px]">
              <div className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-pink-pale font-semibold text-pink-dark">{i + 1}</div>{s}
            </div>
          ))}
        </div>
        <div className="text-[17px] leading-snug text-muted">About 12 minutes. Pencil only; {nm} can rest their hand on the screen.</div>
        <button
          disabled={!valid}
          onClick={onStart}
          className="mt-auto flex h-[92px] items-center justify-center gap-[14px] rounded-[30px] bg-pink text-[32px] font-semibold text-white disabled:opacity-40"
        >
          Start test <Arrow />
        </button>
        <div className="text-center text-[16px] text-muted">A screening tool, not a diagnosis.</div>
      </div>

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
      <div className="flex max-h-[360px] flex-col gap-3 overflow-auto">
        {rows?.map((r) => (
          <div key={r.id} className="flex items-center gap-3 rounded-[20px] border-[3px] border-line p-3 text-ink">
            <div className="flex-1 text-[24px] font-semibold">{r.first_name}<span className="ml-3 text-[18px] font-normal text-muted">age {r.age} · {r.writing_hand}-handed</span></div>
            <button className="rounded-full border-[3px] border-pink px-5 py-1 text-[18px] font-semibold text-pink-dark" onClick={() => onUse(r)}>Test again</button>
            <button className="rounded-full border-[3px] border-concern px-5 py-1 text-[18px] font-semibold text-concern-ink" onClick={() => setDel(r)}>Delete data</button>
          </div>
        ))}
      </div>
    </Modal>
  )
}
