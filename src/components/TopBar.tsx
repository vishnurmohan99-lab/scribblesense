import { Lock } from './Icons'

interface Props {
  label: string
  /** 0 = warm-up, 1..n = tasks */
  idx: number
  total: number
  onLock?: () => void
}

export function TopBar({ label, idx, total, onLock }: Props) {
  return (
    <div className="flex h-[84px] flex-none items-center justify-between px-10">
      <div className="flex min-w-[300px] items-center gap-[18px]">
        <div className="relative h-[49px] w-[150px] flex-none overflow-hidden">
          <img src="/assets/scribblesense-logo.png" alt="ScribbleSense" className="absolute max-w-none" style={{ width: 257, left: -49, top: -40 }} />
        </div>
        <div className="h-8 w-[3px] bg-line" />
        <div className="text-[24px] font-bold text-ink">{label}</div>
      </div>
      <div className="flex items-center gap-[10px]" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={idx}>
        {Array.from({ length: total + 1 }, (_, k) => (
          <div
            key={k}
            className={`h-4 rounded-lg ${k < idx ? 'bg-pink-mid' : k === idx ? 'bg-pink' : 'bg-line'}`}
            style={{ width: k === idx ? 72 : 38 }}
          />
        ))}
      </div>
      <div className="flex min-w-[300px] justify-end">
        <button
          onClick={onLock}
          aria-label="Grown-ups: stop the test"
          className="flex h-[52px] w-[52px] items-center justify-center rounded-full border-[3px] border-line bg-transparent text-muted"
        >
          <Lock />
        </button>
      </div>
    </div>
  )
}
