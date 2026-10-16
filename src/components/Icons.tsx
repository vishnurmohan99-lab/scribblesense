import type { SVGProps } from 'react'

const base = (size: number, p: SVGProps<SVGSVGElement>) => ({
  width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
  strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, ...p,
})

export const Speaker = ({ size = 40, ...p }: { size?: number } & SVGProps<SVGSVGElement>) => (
  <svg {...base(size, p)}><path d="M3 9h4l5-4v14l-5-4H3z" /><path d="M16 8.5a5 5 0 0 1 0 7" /><path d="M18.5 6a8.5 8.5 0 0 1 0 12" /></svg>
)
export const Undo = ({ size = 32, ...p }: { size?: number } & SVGProps<SVGSVGElement>) => (
  <svg {...base(size, p)}><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></svg>
)
export const Trash = ({ size = 32, ...p }: { size?: number } & SVGProps<SVGSVGElement>) => (
  <svg {...base(size, p)}><path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M6 7l1 13h10l1-13" /></svg>
)
export const Check = ({ size = 44, ...p }: { size?: number } & SVGProps<SVGSVGElement>) => (
  <svg {...base(size, { strokeWidth: 2.6, ...p })}><path d="M5 12.5l4.5 4.5L19 7" /></svg>
)
export const Lock = ({ size = 24, ...p }: { size?: number } & SVGProps<SVGSVGElement>) => (
  <svg {...base(size, p)}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
)
export const Arrow = ({ size = 34, ...p }: { size?: number } & SVGProps<SVGSVGElement>) => (
  <svg {...base(size, { strokeWidth: 2.6, ...p })}><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></svg>
)

export const STAR_CLIP =
  'polygon(50% 0%,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)'
