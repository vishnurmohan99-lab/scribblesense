import type { ReactNode } from 'react'

export function Modal({ title, children, actions }: { title: string; children?: ReactNode; actions: ReactNode }) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-ink/40">
      <div className="w-[640px] rounded-[34px] border-[3px] border-line bg-white p-9 shadow-xl">
        <div className="mb-3 text-[34px] font-semibold">{title}</div>
        <div className="mb-7 text-[22px] leading-snug text-muted">{children}</div>
        <div className="flex justify-end gap-4">{actions}</div>
      </div>
    </div>
  )
}

export const btnPrimary =
  'h-16 rounded-[32px] bg-pink px-8 text-[22px] font-semibold text-white disabled:opacity-50'
export const btnOutline =
  'h-16 rounded-[32px] border-[3px] border-pink bg-white px-8 text-[22px] font-semibold text-pink-dark disabled:opacity-50'
export const btnGhost =
  'h-16 rounded-[32px] border-[3px] border-sand bg-white px-7 text-[22px] font-medium text-ink disabled:opacity-50'
