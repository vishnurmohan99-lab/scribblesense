import { useEffect, useState, type ReactNode } from 'react'

export const STAGE_W = 834
export const STAGE_H = 1194

const calc = () => Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H, 2)

interface Props {
  children: ReactNode
  /** pill in the header: "Child" while playing, "Grown-up" on adult screens */
  mode: string
  onHome?: () => void
}

/** Fixed 834x1194 design canvas (iPad Pro 11" portrait), scaled to fit any tablet, with the design's header and decoration. */
export function Stage({ children, mode, onHome }: Props) {
  const [scale, setScale] = useState(calc)
  useEffect(() => {
    const f = () => setScale(calc())
    window.addEventListener('resize', f)
    window.addEventListener('orientationchange', f)
    window.visualViewport?.addEventListener('resize', f)
    const ro = new ResizeObserver(f)
    ro.observe(document.documentElement)
    f()
    return () => {
      window.removeEventListener('resize', f)
      window.removeEventListener('orientationchange', f)
      window.visualViewport?.removeEventListener('resize', f)
      ro.disconnect()
    }
  }, [])
  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-white">
      <div className="relative flex-none overflow-hidden bg-white text-[#1d1a2b]" style={{ width: STAGE_W, height: STAGE_H, transform: `scale(${scale})` }}>
        <div className="absolute inset-0" style={{ backgroundImage: 'url(/assets/fig-bg-decor.png)', backgroundSize: '100% 100%' }} />
        <div className="absolute" style={{ left: -40, top: -30, width: 900, height: 110, backgroundImage: 'url(/assets/fig-cloud.png)', backgroundSize: '230px 80px', backgroundRepeat: 'repeat-x' }} />
        <div className="absolute" style={{ left: -40, bottom: -10, width: 900, height: 130, backgroundImage: 'url(/assets/fig-cloud.png)', backgroundSize: '294px 128px', backgroundRepeat: 'repeat-x', transform: 'scaleY(-1)' }} />
        <div className="absolute inset-x-[25px] top-4 flex h-[55px] items-center justify-between">
          <img src="/assets/fig-logo.png" alt="ScribbleSense" onClick={onHome} className="h-[55px] w-[149px] cursor-pointer" />
          <div className="flex items-center gap-4">
            <div className="flex h-9 w-[153px] items-center justify-center rounded-[30px] border border-[#9B8989] bg-white text-[16px] font-bold text-pink">{mode}</div>
            <img src="/assets/fig-gear.svg" alt="" className="h-[34px] w-[37px]" />
            <div className="relative h-9 w-[34px]">
              <img src="/assets/fig-bell.svg" alt="" className="mt-[6px] h-[30px] w-[28px]" />
              <div className="absolute left-[14px] top-[-4px] flex h-[23px] min-w-[31px] items-center justify-center rounded-lg border-[1.4px] border-white bg-pink text-[17px] text-white">11</div>
            </div>
          </div>
        </div>
        {children}
      </div>
    </div>
  )
}
