import { jsPDF } from 'jspdf'

/**
 * Make the PDF from the results page itself, so the download looks exactly like the screen.
 * The page content is copied off-screen at its design width (834px), each section is rendered to an
 * image, and sections are placed on A4 pages without being cut in half: a heading stays with the
 * section under it, a long list is split into its items, and only a single item taller than a whole
 * page is sliced. Anything marked data-pdf-skip (buttons, links) is left out.
 */
export interface PagePdfInfo {
  title: string
  /** e.g. "Mia · Age 8 · right-handed" */
  who: string
  /** e.g. "20 Oct 2026\nTook 9 min" */
  when: string
  fileName: string
}

const WIDTH = 834 // design width of the app in px
const SIDE = 28 // the page's side padding in px
const PAD = 12 // room around each section in px, so shadows and text edges are not clipped
const A4 = { w: 210, h: 297 }
const MARGIN = 12 // mm
const FOOT = 10 // mm kept free at the bottom for the footer
const HEADING_PX = 60 // blocks shorter than this are headings and stay with the next block

function header(info: PagePdfInfo, logo: string): HTMLElement {
  const el = document.createElement('div')
  el.style.cssText = 'display:flex;align-items:center;gap:18px;padding:20px 26px;border-radius:28px;background:linear-gradient(90deg,#E24A7B,#D91656);color:#fff'
  const img = document.createElement('img')
  img.src = logo
  img.style.cssText = 'height:56px;width:auto;background:#fff;border-radius:16px;padding:6px 10px'
  const col = document.createElement('div')
  col.style.cssText = 'display:flex;flex-direction:column;gap:6px;flex:1'
  const title = document.createElement('div')
  title.style.cssText = 'font-size:30px;font-weight:700;line-height:1.15'
  title.textContent = info.title
  const who = document.createElement('div')
  who.style.cssText = 'font-size:19px;line-height:1.3'
  who.textContent = info.who
  col.append(title, who)
  const when = document.createElement('div')
  when.style.cssText = 'font-size:16px;text-align:right;line-height:1.4;white-space:pre-line'
  when.textContent = info.when
  el.append(img, col, when)
  return el
}

/** Undo the things html2canvas draws differently from the browser. */
function fixForCanvas(root: HTMLElement) {
  // score rings are turned with a CSS transform, which html2canvas ignores on <svg>: turn the circles inside instead
  root.querySelectorAll('svg').forEach((svg) => {
    if (!/rotate\(-90deg\)/.test(svg.getAttribute('style') ?? '')) return
    svg.style.transform = ''
    const half = Number(svg.getAttribute('width')) / 2
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g')
    g.setAttribute('transform', `rotate(-90 ${half} ${half})`)
    while (svg.firstChild) g.appendChild(svg.firstChild)
    svg.appendChild(g)
  })
  // numbers in small round badges come out low and to the side: draw them as SVG text, which renders exactly
  root.querySelectorAll<HTMLElement>('*').forEach((el) => {
    const cs = getComputedStyle(el)
    const text = el.textContent?.trim()
    if (el.children.length || !text || text.length > 3 || el.offsetHeight > 70 || el.offsetHeight < 20) return
    if (!(parseFloat(cs.borderTopLeftRadius) >= el.offsetHeight / 2 - 1) || cs.display !== 'flex') return
    const w = el.offsetWidth, h = el.offsetHeight
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('width', String(w)); svg.setAttribute('height', String(h)); svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'text')
    t.setAttribute('x', String(w / 2)); t.setAttribute('y', String(h / 2))
    t.setAttribute('text-anchor', 'middle'); t.setAttribute('dominant-baseline', 'central')
    t.setAttribute('font-family', cs.fontFamily); t.setAttribute('font-size', cs.fontSize); t.setAttribute('font-weight', cs.fontWeight); t.setAttribute('fill', cs.color)
    t.textContent = text
    svg.appendChild(t)
    el.textContent = ''
    el.appendChild(svg)
  })
  // soft shadows do not render: give white cards a thin outline instead
  root.querySelectorAll<HTMLElement>('*').forEach((el) => {
    const cs = getComputedStyle(el)
    if (cs.boxShadow !== 'none' && !cs.boxShadow.includes('inset') && cs.backgroundColor === 'rgb(255, 255, 255)') {
      el.style.boxShadow = 'none'
      el.style.border = '2px solid #F3DDEF'
    }
  })
}

/**
 * html2canvas finds the text baseline with a tiny hidden GIF; the app's CSS makes every <img> a block,
 * which breaks that measurement and draws all text too low. Let that one image be inline again.
 */
const onclone = (doc: Document) => {
  const s = doc.createElement('style')
  s.textContent = 'img[src^="data:image/gif"]{display:inline!important}'
  doc.head.appendChild(s)
}

export async function downloadPagePdf(page: HTMLElement, info: PagePdfInfo) {
  const { default: html2canvas } = await import('html2canvas')

  // off-screen copy at full design width, with animations finished and controls removed
  const host = document.createElement('div')
  host.className = 'pdf-render'
  host.style.cssText = `position:fixed;left:-20000px;top:0;width:${WIDTH}px;background:#fff;color:#1d1a2b;`
  const style = document.createElement('style')
  style.textContent = '.pdf-render *{animation:none!important;transition:none!important}'
  host.appendChild(style)
  const body = document.createElement('div')
  body.style.cssText = `display:flex;flex-direction:column;padding:0 ${SIDE - PAD}px`
  host.appendChild(body)

  const blocks: HTMLElement[] = [header(info, new URL('/assets/fig-logo.png', location.href).href)]
  for (const child of Array.from(page.children) as HTMLElement[]) {
    if (child.dataset.pdfSkip !== undefined) continue
    const copy = child.cloneNode(true) as HTMLElement
    copy.querySelectorAll('[data-pdf-skip]').forEach((n) => n.remove())
    blocks.push(copy)
  }
  // each block sits in a padded wrapper so its edges (outlines, descenders) are inside the image
  const wrap = (el: HTMLElement) => {
    const w = document.createElement('div')
    w.style.cssText = `padding:${PAD}px;background:#fff`
    w.appendChild(el)
    return w
  }
  for (const b of blocks) body.appendChild(wrap(b))
  document.body.appendChild(host)

  try {
    fixForCanvas(host)
    await document.fonts?.ready
    await Promise.all(Array.from(host.querySelectorAll('img')).map((img) => (img.complete ? null : new Promise((r) => { img.onload = img.onerror = r }))))

    const contentW = A4.w - MARGIN * 2
    const pxToMm = contentW / (WIDTH - 2 * SIDE)
    const padMm = PAD * pxToMm
    const top = MARGIN
    const bottom = A4.h - MARGIN - FOOT
    const pageRoom = bottom - top

    // a list (e.g. the four task cards) taller than a page is laid out item by item
    let wrappers = Array.from(body.children) as HTMLElement[]
    for (let i = 0; i < wrappers.length; i++) {
      const inner = wrappers[i].firstElementChild as HTMLElement
      if (inner.offsetHeight * pxToMm <= pageRoom || inner.children.length < 2 || getComputedStyle(inner).display !== 'flex') continue
      const items = (Array.from(inner.children) as HTMLElement[]).map((c) => {
        const w = wrap(c.cloneNode(true) as HTMLElement)
        w.style.paddingBottom = `${PAD + 14}px`
        return w
      })
      items.forEach((w) => body.insertBefore(w, wrappers[i]))
      wrappers[i].remove()
      wrappers = Array.from(body.children) as HTMLElement[]
      i += items.length - 1
    }

    // render every block first, so headings can look ahead
    const shots: { w: number; h: number; heading: boolean; canvas: HTMLCanvasElement }[] = []
    for (const w of wrappers) {
      const canvas = await html2canvas(w, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false, onclone })
      shots.push({ canvas, w: w.offsetWidth * pxToMm, h: w.offsetHeight * pxToMm, heading: w.offsetHeight - 2 * PAD < HEADING_PX })
    }

    const doc = new jsPDF({ unit: 'mm', format: 'a4' })
    const x = MARGIN - padMm
    let y = top - padMm
    const place = (s: (typeof shots)[number]) => {
      doc.addImage(s.canvas.toDataURL('image/jpeg', 0.92), 'JPEG', x, y, s.w, s.h)
      y += s.h
    }
    for (let i = 0; i < shots.length; i++) {
      const s = shots[i]
      const fits = (h: number) => y + h - padMm <= bottom
      const next = shots[i + 1]
      const need = s.heading && next ? s.h + Math.min(next.h, pageRoom) : Math.min(s.h, pageRoom + 2 * padMm)
      if (y > top - padMm + 1 && !fits(need)) { doc.addPage(); y = top - padMm }
      if (fits(s.h)) { place(s); continue }
      // a single block taller than a page: slice it
      const pxPerMm = s.canvas.height / s.h
      let done = 0
      while (done < s.h - 0.5) {
        const part = Math.min(bottom + padMm - y, s.h - done)
        const slice = document.createElement('canvas')
        slice.width = s.canvas.width
        slice.height = Math.round(part * pxPerMm)
        const ctx = slice.getContext('2d')!
        ctx.fillStyle = '#fff'
        ctx.fillRect(0, 0, slice.width, slice.height)
        ctx.drawImage(s.canvas, 0, Math.round(done * pxPerMm), s.canvas.width, slice.height, 0, 0, s.canvas.width, slice.height)
        doc.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG', x, y, s.w, part)
        done += part
        y += part
        if (done < s.h - 0.5) { doc.addPage(); y = top - padMm }
      }
    }

    const n = doc.getNumberOfPages()
    for (let p = 1; p <= n; p++) {
      doc.setPage(p)
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(106, 99, 132)
      doc.text('ScribbleSense · This is a screening tool, not a medical diagnosis.', MARGIN, A4.h - 8)
      doc.text(`Page ${p} of ${n}`, A4.w - MARGIN, A4.h - 8, { align: 'right' })
    }
    doc.save(info.fileName)
  } finally {
    host.remove()
  }
}
