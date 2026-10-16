import type { ReactNode } from 'react'

export function Modal({ title, children, actions }: { title: string; children?: ReactNode; actions: ReactNode }) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-ink/40 px-8">
      <div className="w-full rounded-[25px] border-[3px] border-[#EECBF4] bg-white p-8 shadow-xl">
        <div className="mb-3 text-[30px] font-bold">{title}</div>
        <div className="mb-7 text-[21px] leading-snug text-ink">{children}</div>
        <div className="flex flex-wrap justify-end gap-3">{actions}</div>
      </div>
    </div>
  )
}

export const btnPrimary =
  'h-[62px] rounded-[30px] bg-[rgba(217,22,86,0.8)] px-8 text-[21px] font-bold text-white shadow-[0_4px_4px_rgba(0,0,0,.25)] disabled:opacity-50'
export const btnOutline =
  'h-[62px] rounded-[30px] border-[3px] border-pink bg-white px-8 text-[21px] font-bold text-pink-dark disabled:opacity-50'
export const btnGhost =
  'h-[62px] rounded-[30px] border-[3px] border-[#CFC2D6] bg-white px-7 text-[21px] font-bold disabled:opacity-50'
