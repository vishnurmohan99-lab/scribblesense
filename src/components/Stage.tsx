import { useEffect, useState, type ReactNode } from 'react'

export const STAGE_W = 1194
export const STAGE_H = 834

const calc = () => Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H, 2)

/** Fixed 1194x834 design canvas (iPad Pro 11" landscape) scaled to fit any tablet. */
export function Stage({ children }: { children: ReactNode }) {
  const [scale, setScale] = useState(calc)
  useEffect(() => {
    const f = () => setScale(calc())
    window.addEventListener('resize', f)
    window.addEventListener('orientationchange', f)
    return () => {
      window.removeEventListener('resize', f)
      window.removeEventListener('orientationchange', f)
    }
  }, [])
  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-bg">
      <div className="relative flex-none overflow-hidden bg-bg" style={{ width: STAGE_W, height: STAGE_H, transform: `scale(${scale})` }}>
        {children}
      </div>
      <div className="rotate-overlay fixed inset-0 z-50 flex-col items-center justify-center gap-4 bg-bg p-8 text-center text-3xl font-semibold">
        <div className="text-6xl">↻</div>
        Please turn your tablet sideways (landscape).
      </div>
    </div>
  )
}
