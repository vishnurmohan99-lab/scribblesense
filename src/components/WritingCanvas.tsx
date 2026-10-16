import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import type { Pt, Stroke } from '../types'
import { canvasToPng } from '../lib/image'

export type GuideKind = 'lines' | 'warmup' | 'shapes'

export interface CanvasHandle {
  undo(): void
  clear(): void
  getStrokes(): Stroke[]
  toPng(): Promise<Blob>
}

interface Props {
  guide: GuideKind
  rowLabels?: boolean
  ink?: string
  disabled?: boolean
  /** testing only (demo mode): accept finger and mouse as well as pen */
  allowAnyPointer?: boolean
  hint?: string
  onInkChange?: (strokeCount: number) => void
}

const ROW_H = 112
const TOP = 6
const GREEN = '#3F9D62'

function drawGuides(ctx: CanvasRenderingContext2D, w: number, h: number, guide: GuideKind, rowLabels: boolean) {
  ctx.fillStyle = '#FFFEFA'
  ctx.fillRect(0, 0, w, h)
  ctx.lineCap = 'butt'
  if (guide === 'lines') {
    const rows = Math.floor((h - TOP) / ROW_H)
    for (let i = 0; i < rows; i++) {
      const y0 = TOP + i * ROW_H
      ctx.setLineDash([])
      ctx.strokeStyle = '#EFE6D3'
      ctx.lineWidth = 2
      line(ctx, 0, y0 + 20, w, y0 + 20)
      ctx.setLineDash([10, 8])
      ctx.strokeStyle = '#CDBF9F'
      ctx.lineWidth = 2.5
      line(ctx, 0, y0 + 52, w, y0 + 52)
      ctx.setLineDash([])
      ctx.strokeStyle = '#8E7F66'
      ctx.lineWidth = 3.5
      line(ctx, 0, y0 + 84, w, y0 + 84)
      if (rowLabels) {
        ctx.fillStyle = '#A79BB8'
        ctx.font = "700 26px 'Comic Neue', 'Comic Sans MS', cursive"
        ctx.fillText(String(i + 1), 16, y0 + 84)
      }
    }
  } else if (guide === 'warmup') {
    ctx.strokeStyle = '#B9AA8E'
    ctx.lineWidth = 6
    ctx.setLineDash([14, 12])
    line(ctx, 70, 93, 610, 93)
    line(ctx, 70, 213, 610, 213)
    line(ctx, 723, 60, 723, 280)
    ctx.beginPath()
    ctx.arc(205, 415, 102, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(660, 420, 177, 97, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = '#fff'
    for (const [x, y] of [[68, 88], [68, 211], [718, 60], [206, 308]]) {
      ctx.fillStyle = '#fff'
      ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = GREEN
      ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill()
    }
  } else {
    // four boxes for the shapes task
    const names = ['circle', 'square', 'triangle', 'cross']
    const gap = 24
    const pad = 24
    const cw = (w - pad * 2 - gap * 3) / 4
    ctx.strokeStyle = '#CDBF9F'
    ctx.lineWidth = 4
    ctx.setLineDash([12, 10])
    names.forEach((n, i) => {
      const x = pad + i * (cw + gap)
      roundRect(ctx, x, pad, cw, h - pad * 2, 22)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = '#A79BB8'
      ctx.font = "700 22px 'Comic Neue', 'Comic Sans MS', cursive"
      ctx.textAlign = 'center'
      ctx.fillText(n, x + cw / 2, h - pad - 14)
      ctx.textAlign = 'left'
      ctx.setLineDash([12, 10])
    })
    ctx.setLineDash([])
  }
  ctx.setLineDash([])
}

function line(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
}
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

const mid = (a: Pt, b: Pt) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const widthFor = (p: Pt) => 2.5 + (p.p || 0.5) * 4.5

/** Draw the segment ending at index i using midpoint quadratic smoothing (smooth ink). */
function drawSeg(ctx: CanvasRenderingContext2D, pts: Pt[], i: number, color: string) {
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (pts.length === 1) {
    ctx.beginPath(); ctx.arc(pts[0].x, pts[0].y, widthFor(pts[0]) / 2, 0, Math.PI * 2); ctx.fill()
    return
  }
  const start = i === 1 ? pts[0] : mid(pts[i - 2], pts[i - 1])
  const end = mid(pts[i - 1], pts[i])
  ctx.lineWidth = widthFor(pts[i])
  ctx.beginPath()
  ctx.moveTo(start.x, start.y)
  ctx.quadraticCurveTo(pts[i - 1].x, pts[i - 1].y, end.x, end.y)
  ctx.stroke()
}
function drawTail(ctx: CanvasRenderingContext2D, pts: Pt[], color: string) {
  if (pts.length < 2) return
  const m = mid(pts[pts.length - 2], pts[pts.length - 1])
  ctx.strokeStyle = color
  ctx.lineCap = 'round'
  ctx.lineWidth = widthFor(pts[pts.length - 1])
  ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y); ctx.stroke()
}

export const WritingCanvas = forwardRef<CanvasHandle, Props>(function WritingCanvas(
  { guide, rowLabels = false, ink = '#26304f', disabled = false, allowAnyPointer = false, hint, onInkChange },
  ref,
) {
  const wrap = useRef<HTMLDivElement>(null)
  const cvs = useRef<HTMLCanvasElement>(null)
  const strokes = useRef<Stroke[]>([])
  const cur = useRef<{ stroke: Stroke; id: number } | null>(null)
  const dims = useRef({ w: 0, h: 0 })
  const [count, setCount] = useState(0)
  const [nudge, setNudge] = useState(false)
  const nudgeTimer = useRef<number>()

  const ctx = () => cvs.current!.getContext('2d')!

  const redraw = useCallback(() => {
    if (!cvs.current) return
    const c = ctx()
    const { w, h } = dims.current
    drawGuides(c, w, h, guide, rowLabels)
    for (const s of strokes.current) {
      if (s.pts.length === 1) drawSeg(c, s.pts, 0, ink)
      for (let i = 1; i < s.pts.length; i++) drawSeg(c, s.pts, i, ink)
      drawTail(c, s.pts, ink)
    }
  }, [guide, rowLabels, ink])

  const resize = useCallback(() => {
    const el = wrap.current
    const c = cvs.current
    if (!el || !c) return
    const w = el.offsetWidth
    const h = el.offsetHeight
    // the app stage is scaled with CSS, so work out real device pixels per layout pixel
    const cssScale = el.getBoundingClientRect().width / w || 1
    const ratio = Math.max(1, cssScale * (window.devicePixelRatio || 1))
    dims.current = { w, h }
    c.width = Math.round(w * ratio)
    c.height = Math.round(h * ratio)
    ctx().setTransform(ratio, 0, 0, ratio, 0, 0)
    redraw()
  }, [redraw])

  useLayoutEffect(() => {
    resize()
    const ro = new ResizeObserver(resize)
    if (wrap.current) ro.observe(wrap.current)
    let raf = 0
    const onWin = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(resize) }
    window.addEventListener('resize', onWin)
    return () => { ro.disconnect(); window.removeEventListener('resize', onWin); cancelAnimationFrame(raf) }
  }, [resize])

  const changed = () => { setCount(strokes.current.length); onInkChange?.(strokes.current.length) }

  useImperativeHandle(ref, () => ({
    undo() { strokes.current.pop(); redraw(); changed() },
    clear() { strokes.current = []; redraw(); changed() },
    getStrokes: () => strokes.current,
    toPng: () => canvasToPng(cvs.current!),
  }))

  const toPt = (e: PointerEvent | React.PointerEvent): Pt => {
    const rect = cvs.current!.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) * dims.current.w) / rect.width,
      y: ((e.clientY - rect.top) * dims.current.h) / rect.height,
      p: e.pressure,
      tiltX: e.tiltX,
      tiltY: e.tiltY,
      t: e.timeStamp,
    }
  }

  const accept = (e: React.PointerEvent) => e.pointerType === 'pen' || allowAnyPointer

  const onDown = (e: React.PointerEvent) => {
    if (disabled) return
    e.preventDefault()
    if (!accept(e)) {
      // Pen only: touch and palm are ignored. Show a gentle reminder.
      setNudge(true)
      window.clearTimeout(nudgeTimer.current)
      nudgeTimer.current = window.setTimeout(() => setNudge(false), 1800)
      return
    }
    if (cur.current) return
    cvs.current!.setPointerCapture(e.pointerId)
    const stroke: Stroke = { pts: [toPt(e)] }
    cur.current = { stroke, id: e.pointerId }
    strokes.current.push(stroke)
    drawSeg(ctx(), stroke.pts, 0, ink)
    changed()
  }

  const onMove = (e: React.PointerEvent) => {
    const c = cur.current
    if (!c || c.id !== e.pointerId) return
    e.preventDefault()
    const native = e.nativeEvent
    const events = native.getCoalescedEvents?.() ?? []
    const list = events.length ? events : [native]
    for (const ev of list) {
      const pts = c.stroke.pts
      const p = toPt(ev)
      const last = pts[pts.length - 1]
      if (Math.hypot(p.x - last.x, p.y - last.y) < 0.4 && p.t - last.t < 50) continue
      pts.push(p)
      drawSeg(ctx(), pts, pts.length - 1, ink)
    }
  }

  const end = (e: React.PointerEvent) => {
    const c = cur.current
    if (!c || c.id !== e.pointerId) return
    drawTail(ctx(), c.stroke.pts, ink)
    cur.current = null
  }

  useEffect(() => () => window.clearTimeout(nudgeTimer.current), [])

  return (
    <div ref={wrap} className="absolute inset-0">
      <canvas
        ref={cvs}
        className="h-full w-full"
        style={{ touchAction: 'none' }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={end}
        onPointerCancel={end}
        onContextMenu={(e) => e.preventDefault()}
      />
      {hint && count === 0 && !nudge && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-[18px] rounded-[26px] border-[3px] border-line bg-white px-8 py-[22px] text-[24px] shadow-[0_8px_24px_rgba(60,40,10,.08)]">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#E14578" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20l1-4L16 5l3 3L8 19z" /><path d="M14 7l3 3" /></svg>
          {hint}
        </div>
      )}
      {nudge && (
        <div className="pointer-events-none absolute left-1/2 top-6 -translate-x-1/2 rounded-[22px] border-[3px] border-pink bg-pink-pale px-6 py-3 text-[24px] font-semibold text-pink-dark">
          Use your pencil ✏️ — rest your hand on the screen
        </div>
      )}
    </div>
  )
})
