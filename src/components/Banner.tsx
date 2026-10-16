import type { ReactNode } from 'react'

interface Props {
  title: string
  sub?: string
  onBack?: () => void
  /** progress dots (0..4); omit to hide */
  dots?: number
  children?: ReactNode
}

/** The pink pill under the header, with back arrow, title, subtitle and progress dots. */
export function Banner({ title, sub, onBack, dots, children }: Props) {
  return (
    <div className="absolute inset-x-[23px] top-[88px] flex h-[84px] flex-col items-center justify-center gap-[2px] rounded-[40px] bg-pink text-white">
      {onBack && (
        <button onClick={onBack} aria-label="Back" className="absolute left-[14px] top-3 flex h-[60px] w-[60px] items-center justify-center">
          <svg width="22" height="40" viewBox="0 0 12 22" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ transform: 'translateY(-6px)' }}><path d="M10 2 2 11l8 9" /></svg>
        </button>
      )}
      <div className="text-[26px] font-bold leading-[1.15]">{title}</div>
      {sub && <div className="text-[20px] leading-[1.2]">{sub}</div>}
      {dots !== undefined && (
        <div className="absolute right-[34px] top-[34px] flex gap-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className={`h-4 w-4 rounded-full border-2 border-white transition-all duration-500 ${i === dots ? 'scale-125 animate-ring' : ''}`} style={{ background: i < dots ? '#fff' : i === dots ? '#FFE9A8' : 'transparent' }} />
          ))}
        </div>
      )}
      {children}
    </div>
  )
}
