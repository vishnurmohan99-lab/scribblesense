/** Resize a canvas to about 1 megapixel and return it as PNG (white background). */
export function canvasToPng(src: HTMLCanvasElement, targetPixels = 1_000_000): Promise<Blob> {
  const scale = Math.min(1, Math.sqrt(targetPixels / (src.width * src.height)))
  const out = document.createElement('canvas')
  out.width = Math.max(1, Math.round(src.width * scale))
  out.height = Math.max(1, Math.round(src.height * scale))
  const ctx = out.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, out.width, out.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(src, 0, 0, out.width, out.height)
  return new Promise((resolve, reject) =>
    out.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not create image'))), 'image/png'),
  )
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader()
    fr.onload = () => resolve(String(fr.result))
    fr.onerror = () => reject(fr.error)
    fr.readAsDataURL(blob)
  })
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const url = await blobToDataUrl(blob)
  return url.slice(url.indexOf(',') + 1)
}
