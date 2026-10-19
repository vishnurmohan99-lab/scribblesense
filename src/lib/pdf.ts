import { jsPDF } from 'jspdf'
import { blobToDataUrl } from './image'
import { LV, type Card, type Lv } from './cards'
import type { AggregateMetrics } from './metrics'
import type { ChildInfo } from '../types'

export interface PdfSample { title: string; blob: Blob; note?: string }
export interface PdfInput {
  child: ChildInfo
  dateLabel: string
  durationLabel: string
  overall: { title: string; text: string; l: Lv }
  overallScore: number | null
  assessment: { risk: string; referral: string; nextSteps: string; groups: { title: string; score: number | null }[] }
  cards: Card[]
  tips: { title: string; detail: string }[]
  agg: AggregateMetrics
  samples: PdfSample[]
  details: { title: string; l: Lv; headline: string; asked: string; written?: string; words?: { expected: string; written: string; correct: boolean }[]; lines: string[]; image?: Blob }[]
  demo: boolean
}

const RGB: Record<Lv, [number, number, number]> = {
  g: [63, 157, 98], a: [217, 164, 65], r: [214, 73, 63], n: [154, 149, 138],
}

function imgSize(url: string): Promise<{ w: number; h: number }> {
  return new Promise((res, rej) => {
    const i = new Image()
    i.onload = () => res({ w: i.naturalWidth, h: i.naturalHeight })
    i.onerror = rej
    i.src = url
  })
}

export async function downloadPdf(inp: PdfInput) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const W = 210
  const M = 16
  const CW = W - M * 2
  let y = M

  const footer = () => {
    const n = doc.getNumberOfPages()
    for (let p = 1; p <= n; p++) {
      doc.setPage(p)
      doc.setFont('helvetica', 'italic'); doc.setFontSize(9); doc.setTextColor(106, 99, 132)
      doc.text('This is a screening tool, not a medical diagnosis.', W / 2, 288, { align: 'center' })
      doc.text(`Page ${p} of ${n}`, W - M, 288, { align: 'right' })
    }
  }
  const ensure = (h: number) => { if (y + h > 280) { doc.addPage(); y = M } }
  const para = (text: string, size = 11, color: [number, number, number] = [73, 66, 104], bold = false, indent = 0) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(...color)
    const lines = doc.splitTextToSize(text, CW - indent) as string[]
    const lh = size * 0.46
    ensure(lines.length * lh + 1)
    doc.text(lines, M + indent, y + size * 0.35)
    y += lines.length * lh + 1.5
  }

  doc.setFillColor(225, 69, 120); doc.rect(0, 0, W, 8, 'F')
  y = 20
  para('ScribbleSense handwriting screening', 20, [225, 69, 120], true)
  para(`${inp.child.firstName} · age ${inp.child.age} · ${inp.child.hand}-handed · ${inp.dateLabel} · ${inp.durationLabel}`, 11, [106, 99, 132])
  if (inp.demo) para('DEMO MODE: these are example results, not based on this child\'s writing.', 11, RGB.r, true)
  y += 3

  // overall
  const col = RGB[inp.overall.l]
  doc.setFillColor(...col); doc.rect(M, y, 3, 5, 'F')
  para(`${inp.overall.title}${inp.overallScore !== null ? `  (${inp.overallScore}/100)` : ''}`, 16, col, true, 6)
  y -= 1
  para(inp.overall.text, 11)
  y += 2
  para(`Assessment: ${inp.assessment.risk}. ${inp.assessment.referral}`, 11, [73, 66, 104], true)
  para(inp.assessment.nextSteps, 10)
  para(inp.assessment.groups.map((g) => `${g.title} ${g.score ?? '-'}`).join('   '), 10, [106, 99, 132])
  y += 3

  // skills
  para('Skills', 14, [73, 66, 104], true)
  for (const c of inp.cards) {
    ensure(12)
    doc.setFillColor(...RGB[c.l]); doc.circle(M + 2, y + 2.5, 1.8, 'F')
    para(`${c.title}: ${LV[c.l].rate}${c.score !== null ? ` (${c.score}/100)` : ''}`, 11, [73, 66, 104], true, 7)
    y -= 1
    para(c.line, 10, [73, 66, 104], false, 7)
  }
  y += 3

  // metrics
  para('Pen measurements (calculated from the stroke data)', 14, [73, 66, 104], true)
  const a = inp.agg
  const rows: [string, string][] = [
    ['Writing time', `${Math.round(a.writingTimeSec)} s`],
    ['Letters per minute (estimate)', a.lettersPerMinute != null ? String(a.lettersPerMinute) : 'n/a'],
    ['Pauses of 2 s or more', `${a.pauseCount} (${a.longPauseCount} longer than 5 s; longest ${a.longestPauseSec} s)`],
    ['Average pressure', a.pressureSupported ? `${Math.round(a.avgPressure * 100)}% (variation ${Math.round(a.pressureVariation * 100)}%)` : 'pen did not report pressure'],
    ['Stroke steadiness (0-100)', String(a.steadiness)],
  ]
  for (const [k, v] of rows) para(`${k}: ${v}`, 10, [73, 66, 104], false, 2)
  y += 3

  // task by task
  para('Task by task', 14, [73, 66, 104], true)
  for (const d of inp.details) {
    ensure(18)
    doc.setFillColor(...RGB[d.l]); doc.circle(M + 2, y + 2.5, 1.8, 'F')
    para(`${d.title} (${LV[d.l].rate})`, 11, [73, 66, 104], true, 7)
    y -= 1
    para(d.asked, 9, [106, 99, 132], false, 7)
    para(d.headline, 10, [73, 66, 104], true, 7)
    if (d.image) {
      const url = await blobToDataUrl(d.image)
      const { w, h } = await imgSize(url)
      const iw = 85
      const ih = (iw * h) / w
      ensure(ih + 4)
      doc.addImage(url, 'PNG', M + 7, y, iw, ih)
      doc.setDrawColor(233, 211, 238); doc.rect(M + 7, y, iw, ih)
      y += ih + 3
    }
    if (d.written) para(`Written: "${d.written}"`, 10, [73, 66, 104], false, 7)
    if (d.words) para(d.words.map((w) => (w.correct ? `${w.expected} (correct)` : `${w.expected} -> ${w.written || 'missing'}`)).join('   '), 10, [73, 66, 104], false, 7)
    for (const ln of d.lines) para(`- ${ln}`, 9.5, [73, 66, 104], false, 9)
    y += 2
  }
  y += 2

  // tips
  para('Practice ideas', 14, [73, 66, 104], true)
  inp.tips.forEach((t, i) => {
    para(`${i + 1}. ${t.title}`, 11, [168, 42, 89], true)
    y -= 1
    para(t.detail, 10, [73, 66, 104], false, 5)
  })

  // samples
  if (inp.samples.length) {
    doc.addPage(); y = M
    para('Writing samples', 14, [73, 66, 104], true)
    const colW = (CW - 6) / 2
    let col2 = 0
    let rowH = 0
    let rowY = y
    for (const s of inp.samples) {
      const url = await blobToDataUrl(s.blob)
      const { w, h } = await imgSize(url)
      const ih = (colW * h) / w
      const need = ih + 14
      if (col2 === 0) {
        if (rowY + need > 280) { doc.addPage(); rowY = M }
        rowH = 0
      }
      const x = M + col2 * (colW + 6)
      doc.addImage(url, 'PNG', x, rowY, colW, ih)
      doc.setDrawColor(233, 211, 238); doc.rect(x, rowY, colW, ih)
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(73, 66, 104)
      doc.text(s.title, x, rowY + ih + 5)
      if (s.note) { doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(106, 99, 132); doc.text(s.note, x, rowY + ih + 9.5, { maxWidth: colW }) }
      rowH = Math.max(rowH, need)
      if (col2 === 1) { rowY += rowH; col2 = 0 } else col2 = 1
    }
  }

  footer()
  const safe = inp.child.firstName.replace(/[^\w-]+/g, '_')
  doc.save(`scribblesense-${safe}-${new Date().toISOString().slice(0, 10)}.pdf`)
}
