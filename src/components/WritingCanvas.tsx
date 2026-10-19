import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import type { Pt, Stroke, TraceResult } from '../types'
import { canvasToPng } from '../lib/image'
import { ROW_H, ROW_TOP } from '../lib/highlights'

export type GuideKind = 'lines' | 'warmup' | 'shape'

export interface TraceLive {
  /** % of outline covered so far */
  cov: number
  off: boolean
  side: '' | 'in' | 'out'
  /** % of pen points so far that left the line */
  offPct: number
}

export interface CanvasHandle {
  undo(): void
  clear(): void
  getStrokes(): Stroke[]
  getSize(): { w: number; h: number }
  getTrace(): TraceResult
  toPng(): Promise<Blob>
}

interface Props {
  guide: GuideKind
  rowLabels?: boolean
  shape?: [number, number][]
  penColor: string
  penWidth: number
  disabled?: boolean
  /** testing only (demo mode): accept finger and mouse as well as pen */
  allowAnyPointer?: boolean
  onToast?: (msg: string) => void
  onInkChange?: (strokeCount: number) => void
  onTrace?: (t: TraceLive) => void
  /** warm-up and lined tasks: the pen is outside its line or row right now */
  onWarn?: (outside: boolean) => void
}

const GREEN = '#3F9D62'
const CARD_H = 112 // height of a writing card inside its 136px row slot
const OFF = '#E0314B'
const TOL = 24 // design units away from the line before it counts as "off"
const VB_W = 806
const VB_H = 750

const WARM_PATHS: { d: string; x: number; y: number; rot: number }[] = [
  { d: 'M90 90 H716', x: 90, y: 90, rot: 0 },
  { d: 'M90 230 L190 170 L290 290 L390 170 L490 290 L590 170 L716 250', x: 90, y: 230, rot: -31 },
  { d: 'M90 400 C170 320 250 480 330 400 S490 320 570 400 S680 470 716 410', x: 90, y: 400, rot: -38 },
  { d: 'M300 590 A100 100 0 1 0 100 590 A100 100 0 1 0 300 590', x: 300, y: 590, rot: -90 },
  { d: 'M700 590 A140 80 0 1 0 420 590 A140 80 0 1 0 700 590', x: 700, y: 590, rot: -90 },
]

let warmSamples: [number, number][] | null = null
/** points along the warm-up paths, used to tell when the pen leaves them */
function warmGuide(): [number, number][] {
  if (!warmSamples) {
    const g: [number, number][] = []
    for (const wp of WARM_PATHS) {
      const el = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      el.setAttribute('d', wp.d)
      const len = el.getTotalLength()
      for (let l = 0; l <= len; l += 5) { const q = el.getPointAtLength(l); g.push([q.x, q.y]) }
    }
    warmSamples = g
  }
  return warmSamples
}

const mapTo = (w: number, h: number) => {
  const s = Math.min(w / VB_W, h / VB_H)
  return { s, ox: (w - VB_W * s) / 2, oy: (h - VB_H * s) / 2 }
}

function polyPath(v: [number, number][]): Path2D {
  const p = new Path2D()
  v.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)))
  p.closePath()
  return p
}

function startDot(ctx: CanvasRenderingContext2D, x: number, y: number, rotDeg: number, r: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.setLineDash([])
  ctx.fillStyle = GREEN
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 5
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  ctx.rotate((rotDeg * Math.PI) / 180)
  ctx.lineWidth = 2.6
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  ctx.stroke(new Path2D('M-6 0h12m-4.5-4.5 4.5 4.5-4.5 4.5'))
  ctx.restore()
}

/** pale band + dotted centre line, as in the design */
function band(ctx: CanvasRenderingContext2D, path: Path2D, bandW: number) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  ctx.setLineDash([])
  ctx.strokeStyle = '#F6E3F9'; ctx.lineWidth = bandW; ctx.stroke(path)
  ctx.setLineDash([1, 13]); ctx.strokeStyle = '#C79BD6'; ctx.lineWidth = 4; ctx.stroke(path)
  ctx.setLineDash([])
}

function drawGuides(ctx: CanvasRenderingContext2D, w: number, h: number, guide: GuideKind, rowLabels: boolean, shape?: [number, number][]) {
  ctx.clearRect(0, 0, w, h)
  if (guide === 'lines') {
    // each row is a white card with four guide lines (dotted top, blue dashed middle, pink baseline, dotted bottom)
    const rows = Math.min(5, Math.ceil((h - ROW_TOP) / ROW_H))
    ctx.lineCap = 'butt'
    for (let i = 0; i < rows; i++) {
      const y0 = ROW_TOP + i * ROW_H
      ctx.save()
      ctx.setLineDash([])
      ctx.shadowColor = 'rgba(168,42,89,.07)'
      ctx.shadowBlur = 10
      ctx.shadowOffsetY = 3
      ctx.fillStyle = '#ffffff'
      roundRect(ctx, 10, y0, w - 20, CARD_H, 22)
      ctx.fill()
      ctx.restore()
      ctx.setLineDash([])
      ctx.strokeStyle = '#F0DDF5'
      ctx.lineWidth = 2
      roundRect(ctx, 10, y0, w - 20, CARD_H, 22)
      ctx.stroke()
      ctx.save()
      roundRect(ctx, 10, y0, w - 20, CARD_H, 22)
      ctx.clip()
      for (const [o, lw, c, dash] of [[12, 2, '#DCCBE6', [2, 4]], [42, 2, '#A9CBEE', [8, 6]], [72, 3, 'rgba(225,69,120,.6)', []], [100, 2, '#DCCBE6', [2, 4]]] as const) {
        ctx.setLineDash([...dash])
        ctx.strokeStyle = c
        ctx.lineWidth = lw
        line(ctx, 10, y0 + o, w - 10, y0 + o)
      }
      ctx.restore()
      if (rowLabels) {
        ctx.setLineDash([])
        ctx.fillStyle = '#D9C9E3'
        ctx.font = "700 24px 'Comic Neue', 'Comic Sans MS', cursive"
        ctx.fillText(String(i + 1), 24, y0 + 59)
      }
    }
  } else {
    const m = mapTo(w, h)
    ctx.save()
    ctx.translate(m.ox, m.oy)
    ctx.scale(m.s, m.s)
    if (guide === 'warmup') {
      for (const p of WARM_PATHS) {
        band(ctx, new Path2D(p.d), 38)
        startDot(ctx, p.x, p.y, p.rot, 17)
      }
    } else if (shape) {
      band(ctx, polyPath(shape), 48)
      const [a, b] = [shape[0], shape[1]]
      startDot(ctx, a[0], a[1], (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI, 19)
    }
    ctx.restore()
  }
  ctx.setLineDash([])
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

function line(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
}

const mid = (a: Pt, b: Pt) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const widthOf = (p: Pt, wm: number) => (2.5 + p.p * 4) * wm

/** Draw the segment ending at index i with midpoint quadratic smoothing (smooth ink). */
function drawSeg(ctx: CanvasRenderingContext2D, s: Stroke, i: number) {
  const pts = s.pts
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  ctx.setLineDash([])
  if (pts.length === 1) {
    ctx.fillStyle = s.color
    ctx.beginPath(); ctx.arc(pts[0].x, pts[0].y, 2.5 * s.wm, 0, Math.PI * 2); ctx.fill()
    return
  }
  const start = i === 1 ? pts[0] : mid(pts[i - 2], pts[i - 1])
  const end = mid(pts[i - 1], pts[i])
  ctx.strokeStyle = pts[i].off ? OFF : s.color
  ctx.lineWidth = widthOf(pts[i], s.wm)
  ctx.beginPath()
  ctx.moveTo(start.x, start.y)
  ctx.quadraticCurveTo(pts[i - 1].x, pts[i - 1].y, end.x, end.y)
  ctx.stroke()
}
function drawTail(ctx: CanvasRenderingContext2D, s: Stroke) {
  const pts = s.pts
  if (pts.length < 2) return
  const m = mid(pts[pts.length - 2], pts[pts.length - 1])
  ctx.strokeStyle = pts[pts.length - 1].off ? OFF : s.color
  ctx.lineCap = 'round'
  ctx.lineWidth = widthOf(pts[pts.length - 1], s.wm)
  ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y); ctx.stroke()
}

export const WritingCanvas = forwardRef<CanvasHandle, Props>(function WritingCanvas(
  { guide, rowLabels = false, shape, penColor, penWidth, disabled = false, allowAnyPointer = false, onToast, onInkChange, onTrace, onWarn },
  ref,
) {
  const wrap = useRef<HTMLDivElement>(null)
  const cvs = useRef<HTMLCanvasElement>(null)
  const strokes = useRef<Stroke[]>([])
  const cur = useRef<{ stroke: Stroke; id: number; row?: number } | null>(null)
  const warned = useRef(false)
  const dims = useRef({ w: 0, h: 0 })
  const lastPen = useRef(0)
  const lastTrace = useRef('')
  const tracing = guide === 'shape' && !!shape

  // tracing bookkeeping (port of the prototype's coverage logic)
  const tr = useRef({ on: 0, off: 0, cov: new Set<number>() })
  const samples = useRef<{ x: number; y: number }[]>([])
  useEffect(() => {
    const g: { x: number; y: number }[] = []
    if (shape) {
      for (let i = 0; i < shape.length; i++) {
        const a = shape[i], b = shape[(i + 1) % shape.length]
        const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5)
        for (let j = 0; j < n; j++) g.push({ x: a[0] + ((b[0] - a[0]) * j) / n, y: a[1] + ((b[1] - a[1]) * j) / n })
      }
    }
    samples.current = g
  }, [shape])

  const ctx = () => cvs.current!.getContext('2d')!

  const track = (p: Pt) => {
    if (!shape) return
    const m = mapTo(dims.current.w, dims.current.h)
    let best = 1e9
    const near: number[] = []
    samples.current.forEach((g, i) => {
      const dx = m.ox + g.x * m.s - p.x, dy = m.oy + g.y * m.s - p.y
      const d2 = dx * dx + dy * dy
      if (d2 < best) best = d2
      if (d2 <= (18 * m.s) ** 2) near.push(i)
    })
    p.off = Math.sqrt(best) / m.s > TOL
    const px = (p.x - m.ox) / m.s, py = (p.y - m.oy) / m.s
    let ins = false
    for (let i = 0, j = shape.length - 1; i < shape.length; j = i++)
      if (shape[i][1] > py !== shape[j][1] > py && px < ((shape[j][0] - shape[i][0]) * (py - shape[i][1])) / (shape[j][1] - shape[i][1]) + shape[i][0]) ins = !ins
    p.side = ins ? 'in' : 'out'
    if (p.off) tr.current.off++
    else {
      tr.current.on++
      near.forEach((i) => tr.current.cov.add(i))
    }
  }

  const report = (off: boolean, side: '' | 'in' | 'out') => {
    if (!tracing || !onTrace) return
    const cov = samples.current.length ? Math.round((tr.current.cov.size / samples.current.length) * 100) : 0
    const tot = tr.current.on + tr.current.off
    const offPct = tot ? Math.round((tr.current.off / tot) * 100) : 0
    const key = `${cov}|${off}|${side}|${offPct}`
    if (key === lastTrace.current) return
    lastTrace.current = key
    onTrace({ cov, off, side, offPct })
  }

  const recompute = () => {
    tr.current = { on: 0, off: 0, cov: new Set() }
    if (tracing) {
      strokes.current.forEach((s) => s.pts.forEach(track))
      report(false, '')
    }
  }

  const redraw = useCallback(() => {
    if (!cvs.current) return
    const c = ctx()
    const { w, h } = dims.current
    drawGuides(c, w, h, guide, rowLabels, shape)
    for (const s of strokes.current) {
      if (s.pts.length === 1) drawSeg(c, s, 0)
      for (let i = 1; i < s.pts.length; i++) drawSeg(c, s, i)
      drawTail(c, s)
    }
  }, [guide, rowLabels, shape])

  const resize = useCallback(() => {
    const el = wrap.current
    const c = cvs.current
    if (!el || !c) return
    const w = el.offsetWidth
    const h = el.offsetHeight
    if (!w || !h) return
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

  const changed = () => onInkChange?.(strokes.current.length)

  useImperativeHandle(ref, () => ({
    undo() { strokes.current.pop(); redraw(); recompute(); changed() },
    clear() { strokes.current = []; redraw(); recompute(); changed() },
    getStrokes: () => strokes.current,
    getSize: () => dims.current,
    getTrace: () => {
      const { on, off, cov } = tr.current
      return { acc: (on / (on + off || 1)) * 100, cov: samples.current.length ? (cov.size / samples.current.length) * 100 : 0 }
    },
    toPng: () => canvasToPng(cvs.current!),
  }))

  const toPt = (e: PointerEvent | React.PointerEvent): Pt => {
    const rect = cvs.current!.getBoundingClientRect()
    const p: Pt = {
      x: ((e.clientX - rect.left) * dims.current.w) / rect.width,
      y: ((e.clientY - rect.top) * dims.current.h) / rect.height,
      p: e.pointerType === 'pen' ? e.pressure || 0.5 : 0.5,
      tiltX: e.tiltX,
      tiltY: e.tiltY,
      t: e.timeStamp,
    }
    if (tracing) track(p)
    return p
  }

  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'pen') lastPen.current = performance.now()
    if (disabled) return
    e.preventDefault()
    if (e.pointerType !== 'pen') {
      // A palm often lands just after the pen, so touch within 2s of the pen is always ignored.
      if (e.pointerType === 'touch' && performance.now() - lastPen.current < 2000) return
      // Pen only unless the grown-up allowed finger and mouse on the setup screen.
      if (!allowAnyPointer) {
        onToast?.('Use the pencil to write')
        return
      }
    }
    if (cur.current) return
    try { cvs.current!.setPointerCapture(e.pointerId) } catch { /* ignore */ }
    const stroke: Stroke = { pts: [toPt(e)], color: penColor, wm: penWidth }
    cur.current = { stroke, id: e.pointerId }
    strokes.current.push(stroke)
    drawSeg(ctx(), stroke, 0)
    changed()
  }

  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType === 'pen') lastPen.current = performance.now()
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
      if (!tracing) {
        let outside = false
        if (guide === 'warmup') {
          const m = mapTo(dims.current.w, dims.current.h)
          const gx = (p.x - m.ox) / m.s, gy = (p.y - m.oy) / m.s
          let best = 1e9
          for (const q of warmGuide()) { const d = (q[0] - gx) ** 2 + (q[1] - gy) ** 2; if (d < best) best = d }
          outside = Math.sqrt(best) > 26
        } else {
          // lined tasks: stay inside the row where the stroke started
          const rw = Math.floor((p.y - ROW_TOP) / ROW_H)
          if (c.row === undefined) c.row = Math.max(0, Math.min(4, rw))
          const ry = p.y - ROW_TOP - c.row * ROW_H
          outside = rw !== c.row || ry < -4 || ry > CARD_H + 4
        }
        p.off = outside
        if (outside !== warned.current) { warned.current = outside; onWarn?.(outside) }
      }
      pts.push(p)
      drawSeg(ctx(), c.stroke, pts.length - 1)
      if (tracing) report(!!p.off, p.side ?? '')
    }
  }

  const end = (e: React.PointerEvent) => {
    const c = cur.current
    if (!c || c.id !== e.pointerId) return
    drawTail(ctx(), c.stroke)
    cur.current = null
    if (warned.current) { warned.current = false; onWarn?.(false) }
  }

  const [, force] = useState(0)
  useEffect(() => { force((n) => n + 1) }, [])

  return (
    <div ref={wrap} className="absolute inset-0">
      <canvas
        ref={cvs}
        className="h-full w-full cursor-crosshair"
        style={{ touchAction: 'none' }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={end}
        onPointerCancel={end}
        onContextMenu={(e) => e.preventDefault()}
      />
    </div>
  )
})
