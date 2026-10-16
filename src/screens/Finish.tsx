import { useEffect, useState } from 'react'

const COLS = ['#9B6BD6', '#D9A441', '#3F9D62', '#D6753F', '#C77CB8']
const CONFETTI = Array.from({ length: 30 }, (_, i) => ({
  x: (i * 37 + 11) % 96, w: 14 + (i % 4) * 6, h: i % 3 === 0 ? 14 + (i % 4) * 6 : 30,
  r: i % 3 === 0 ? '50%' : '6px', bg: COLS[i % 5], d: 4 + (i % 5), dl: -(i % 7),
}))

interface Props {
  name: string
  status: 'running' | 'done' | 'error'
  error?: string
  onView: () => void
  onRetry: () => void
}

export function FinishScreen({ name, status, error, onView, onRetry }: Props) {
  const [secs, setSecs] = useState(0)
  useEffect(() => {
    if (status !== 'running') { setSecs(0); return }
    const id = window.setInterval(() => setSecs((n) => n + 1), 1000)
    return () => window.clearInterval(id)
  }, [status])
  const slow = status === 'running' && secs >= 8
  return (
    <div className="absolute inset-0 overflow-hidden">
      {CONFETTI.map((c, i) => (
        <div key={i} className="absolute top-0" style={{ left: `${c.x}%`, width: c.w, height: c.h, borderRadius: c.r, background: c.bg, animation: `fall ${c.d}s linear ${c.dl}s infinite` }} />
      ))}
      <div className="absolute inset-x-[23px] top-[88px] flex h-[84px] items-center justify-center rounded-[40px] bg-pink text-[32px] font-bold text-white">All tasks finished</div>
      <img src="/assets/m7.png" alt="" className="absolute left-1/2 top-[290px] -ml-[190px] w-[380px] animate-bob mix-blend-multiply" />
      <div className="absolute inset-x-0 top-[720px] animate-pop text-center text-[104px] font-bold leading-none">Great job!</div>
      <div className="absolute inset-x-0 top-[850px] animate-fade-up text-center text-[32px]" style={{ animationDelay: '.4s' }}>You finished all the writing, {name}.</div>
      {status === 'error' && (
        <div className="absolute inset-x-[60px] top-[985px] rounded-2xl bg-white p-3 text-center text-[18px] text-concern-ink">{error}</div>
      )}
      {slow && (
        <div className="absolute inset-x-[60px] top-[985px] animate-fade-up rounded-2xl bg-white p-3 text-center text-[18px] text-ink">
          Still working ({secs}s). The AI can take a minute or two, especially the free models.
        </div>
      )}
      {(slow || status === 'error') && (
        <button onClick={onView} className="absolute left-[232px] top-[1040px] flex h-[55px] w-[370px] items-center justify-center rounded-[30px] border-[3px] border-pink bg-white text-[20px] font-bold text-pink-dark">
          See pen results now
        </button>
      )}
      <button
        onClick={status === 'error' ? onRetry : onView}
        disabled={status === 'running'}
        className="absolute left-[232px] top-[1108px] flex h-[65px] w-[370px] items-center justify-center gap-[10px] rounded-[30px] bg-[rgba(217,22,86,0.8)] text-[24px] font-bold text-white shadow-[0_4px_4px_rgba(0,0,0,.25)] disabled:opacity-60"
      >
        {status === 'running' ? 'Getting results ready…' : status === 'error' ? 'Try again' : 'Grown-ups: view results'}
      </button>
    </div>
  )
}
