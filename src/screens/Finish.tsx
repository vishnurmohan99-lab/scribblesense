import { STAR_CLIP, Lock } from '../components/Icons'

const COLS = ['#9B6BD6', '#D9A441', '#3F9D62', '#D6753F', '#C77CB8']
const CONFETTI = Array.from({ length: 30 }, (_, i) => ({
  x: (i * 37 + 11) % 96, y: (i * 53 + 7) % 90, w: 14 + (i % 4) * 6, h: i % 3 === 0 ? 14 + (i % 4) * 6 : 30,
  r: i % 3 === 0 ? '50%' : '6px', bg: COLS[i % 5], rot: (i * 47) % 180,
}))

interface Props {
  name: string
  status: 'running' | 'done' | 'error'
  error?: string
  onView: () => void
  onRetry: () => void
}

export function FinishScreen({ name, status, error, onView, onRetry }: Props) {
  const star = (w: number, h: number) => <div style={{ width: w, height: h, background: '#E8B94A', clipPath: STAR_CLIP }} />
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-[26px] bg-[#F9ECFB]">
      {CONFETTI.map((c, i) => (
        <div key={i} className="absolute" style={{ left: `${c.x}%`, top: `${c.y}%`, width: c.w, height: c.h, borderRadius: c.r, background: c.bg, transform: `rotate(${c.rot}deg)` }} />
      ))}
      <div className="relative flex items-end gap-[18px]">{star(100, 96)}{star(150, 144)}{star(100, 96)}</div>
      <div className="relative text-[104px] font-bold leading-none">Great job!</div>
      <div className="relative text-[36px]">You finished all the writing, {name}.</div>
      <div className="absolute bottom-9 right-10 flex flex-col items-end gap-2">
        {status === 'error' && (
          <div className="max-w-[460px] rounded-2xl bg-white p-3 text-right text-[18px] text-concern-ink">{error}</div>
        )}
        <button
          onClick={status === 'error' ? onRetry : onView}
          disabled={status === 'running'}
          className="flex h-[60px] items-center gap-3 rounded-[30px] border-[3px] border-sand bg-white px-[26px] text-[22px] font-medium disabled:opacity-60"
        >
          <Lock />
          {status === 'running' ? 'Getting results ready…' : status === 'error' ? 'Try again' : 'View results (grown-ups)'}
        </button>
      </div>
    </div>
  )
}
