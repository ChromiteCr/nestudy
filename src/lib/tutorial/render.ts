import { PDFJS_DOCUMENT_OPTIONS } from '@/lib/paper/pdfjs-assets'

/**
 * 练习框的 PDF 结果画成图（M6l）。每页画到一个 canvas，再把页面下方的空白裁掉：
 * 一个公式的片段也会编出一整页 A4，不裁的话读者看到的是一大片白纸，公式缩在左上角。
 * 顺便取出每页的文字，习题判定要用。
 */

type Pdfjs = typeof import('pdfjs-dist')
let loading: Promise<Pdfjs> | null = null

function loadPdfjs(): Promise<Pdfjs> {
  loading ??= (async () => {
    const [lib, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
    if (!lib.GlobalWorkerOptions.workerSrc) lib.GlobalWorkerOptions.workerSrc = worker.default
    return lib
  })().catch((error: unknown) => {
    loading = null
    throw error
  })
  return loading
}

export interface RenderedPdf {
  pages: HTMLCanvasElement[]
  texts: string[]
}

/** 从下往上找最后一行不是纯白的像素，留一点边，下面的剪掉 */
function trimBottom(canvas: HTMLCanvasElement, margin: number): HTMLCanvasElement {
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  const { width, height } = canvas
  const data = ctx.getImageData(0, 0, width, height).data
  let last = -1
  for (let y = height - 1; y >= 0 && last < 0; y--) {
    const row = y * width * 4
    for (let x = 0; x < width; x += 2) {
      const i = row + x * 4
      if (data[i]! < 245 || data[i + 1]! < 245 || data[i + 2]! < 245) {
        last = y
        break
      }
    }
  }
  if (last < 0) return canvas
  const cut = Math.min(height, last + margin)
  const out = document.createElement('canvas')
  out.width = width
  out.height = cut
  out.getContext('2d')!.drawImage(canvas, 0, 0)
  return out
}

export async function renderPdf(base64: string, cssWidth: number, maxPages = 4): Promise<RenderedPdf & { total: number }> {
  const lib = await loadPdfjs()
  const data = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
  const task = lib.getDocument({ data, ...PDFJS_DOCUMENT_OPTIONS })
  try {
    const doc = await task.promise
    const pages: HTMLCanvasElement[] = []
    const texts: string[] = []
    const ratio = Math.min(2, window.devicePixelRatio || 1)
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n)
      const content = await page.getTextContent()
      texts.push(content.items.map((item) => ('str' in item ? item.str : '')).join(' '))
      if (n > maxPages) continue
      const base = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: (cssWidth / base.width) * ratio })
      const canvas = document.createElement('canvas')
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvasContext: ctx, viewport, canvas } as never).promise
      // 多页的只裁最后一页：中间页留着整页，读者看得出分页
      pages.push(n === doc.numPages ? trimBottom(canvas, Math.round(24 * ratio)) : canvas)
    }
    return { pages, texts, total: doc.numPages }
  } finally {
    void task.destroy()
  }
}
