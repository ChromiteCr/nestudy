import { PDFJS_DOCUMENT_OPTIONS } from '@/lib/paper/pdfjs-assets'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Minus, MoveHorizontal, Plus } from 'lucide-react'
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist'
import type { EventBus, PDFLinkService, PDFViewer as Viewer } from 'pdfjs-dist/web/pdf_viewer.mjs'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api'
import { readBuildPdf } from '@/lib/api/files'
import type { ForwardHit } from '@/lib/paper/synctex'
import { useSyncStore, type PdfSpot } from '@/stores/syncStore'

type Pdfjs = {
  lib: typeof import('pdfjs-dist')
  viewer: typeof import('pdfjs-dist/web/pdf_viewer.mjs')
}

let loading: Promise<Pdfjs> | null = null

/**
 * pdf.js 在第一次打开预览时才下载。阅读器模块不 import 库本身，而是读 `globalThis.pdfjsLib`：
 * 必须等库执行完再载入阅读器，两个并发 import 的话谁先执行说不准。
 */
function loadPdfjs(): Promise<Pdfjs> {
  loading ??= (async () => {
    const lib = await import('pdfjs-dist')
    if (!('pdfjsLib' in globalThis)) Object.assign(globalThis, { pdfjsLib: lib })
    const [viewer, worker] = await Promise.all([
      import('pdfjs-dist/web/pdf_viewer.mjs'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
      import('pdfjs-dist/web/pdf_viewer.css'),
    ])
    lib.GlobalWorkerOptions.workerSrc = worker.default
    return { lib, viewer }
  })().catch((error: unknown) => {
    // 分块没载下来（网络抖了一下）：别把失败缓存住，下次打开再试
    loading = null
    throw error
  })
  return loading
}

interface Instance {
  viewer: Viewer
  link: PDFLinkService
  eventBus: EventBus
  doc: PDFDocumentProxy | null
  /** 想要的缩放：「适应宽度」这种预设，或者按钮点出来的倍数。预设要跟着容器宽度重算 */
  scale: string
}

const PRESETS = new Set(['page-width', 'page-fit', 'auto'])

/** pdf.js 阅读器里的一页。类型声明里 getPageView 返回 any，这里只写用得到的几样 */
interface PageView {
  div: HTMLDivElement
  viewport: {
    viewBox: number[]
    convertToViewportPoint(x: number, y: number): number[]
    convertToPdfPoint(x: number, y: number): number[]
  }
}

const pageViewOf = (viewer: Viewer, index: number) => viewer.getPageView(index) as PageView | undefined

/** 页面上一点（相对页面内容左上角的 CSS 像素）换成 SyncTeX 的坐标：bp，从页面左上角往右、往下量 */
function toSpot(view: PageView, page: number, left: number, top: number): PdfSpot {
  const [x = 0, y = 0] = view.viewport.convertToPdfPoint(left, top)
  const [x0 = 0, , , y1 = 0] = view.viewport.viewBox
  return { page, x: x - x0, y: y1 - y }
}

/** 双击的那一点 */
function spotAt(viewer: Viewer, event: MouseEvent): PdfSpot | null {
  const element = (event.target as Element | null)?.closest('.page') as HTMLElement | null
  const page = Number(element?.dataset.pageNumber)
  if (!element || !Number.isInteger(page) || page < 1) return null
  const view = pageViewOf(viewer, page - 1)
  if (!view) return null
  const rect = view.div.getBoundingClientRect()
  return toSpot(view, page, event.clientX - rect.left - view.div.clientLeft, event.clientY - rect.top - view.div.clientTop)
}

/** 可见区域顶上那一页、往下一英寸那一点：和 Overleaf 的「←」一样。顶上正好是页缝时算下一页的开头 */
function viewSpot(viewer: Viewer, container: HTMLElement): PdfSpot | null {
  const box = container.getBoundingClientRect()
  for (let i = 0; i < viewer.pagesCount; i++) {
    const view = pageViewOf(viewer, i)
    if (!view) continue
    const rect = view.div.getBoundingClientRect()
    if (rect.bottom <= box.top) continue
    const spot = toSpot(
      view,
      i + 1,
      Math.max(0, box.left - rect.left - view.div.clientLeft),
      Math.max(0, box.top - rect.top - view.div.clientTop),
    )
    const [, y0 = 0, , y1 = 0] = view.viewport.viewBox
    return { ...spot, y: Math.min(spot.y + 72, y1 - y0) }
  }
  return null
}

/** 滚到定位到的地方（放在可见区域偏上三分之一），把那几块黄色闪两秒 */
function reveal(viewer: Viewer, container: HTMLElement, hit: ForwardHit): void {
  const view = pageViewOf(viewer, hit.page - 1)
  if (!view) return
  const [x0 = 0, , , y1 = 0] = view.viewport.viewBox
  const marks = hit.rects.map((r) => {
    // SyncTeX 的 y 从上往下量，PDF 的 y 从下往上量；一行空的盒子高度为 0，给个最小高度才看得见
    const [ax = 0, ay = 0] = view.viewport.convertToViewportPoint(x0 + r.x, y1 - r.y)
    const [bx = 0, by = 0] = view.viewport.convertToViewportPoint(x0 + r.x + r.width, y1 - r.y - Math.max(r.height, 8))
    return { left: Math.min(ax, bx), top: Math.min(ay, by), width: Math.abs(bx - ax), height: Math.abs(by - ay) }
  })
  const first = marks[0]
  if (!first) return
  const page = view.div.getBoundingClientRect()
  const box = container.getBoundingClientRect()
  container.scrollTop += page.top - box.top + view.div.clientTop + first.top - container.clientHeight * 0.3
  if (container.scrollWidth > container.clientWidth) {
    container.scrollLeft += page.left - box.left + view.div.clientLeft + first.left - 24
  }
  for (const m of marks) {
    const mark = document.createElement('div')
    Object.assign(mark.style, {
      position: 'absolute',
      left: `${m.left - 2}px`,
      top: `${m.top - 1}px`,
      width: `${m.width + 4}px`,
      height: `${m.height + 2}px`,
      background: 'rgb(250 204 21 / 0.4)',
      borderRadius: '2px',
      pointerEvents: 'none',
      zIndex: '10',
    })
    view.div.append(mark)
    const fade = mark.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], {
      duration: 2000,
      easing: 'ease-out',
      fill: 'forwards',
    })
    fade.onfinish = () => mark.remove()
  }
}

/**
 * 编译出来的 PDF。
 *
 * 不用浏览器自带的阅读器（iframe 里放 blob）：每次重编它都跳回第一页、缩放也还原，
 * 边改边看就得反复翻回原处，以后加自动编译更是没法用。pdf.js 的阅读器能在换文档时留住位置。
 *
 * `at` 是服务端那份 PDF 的时刻，变了才重新下载。失败的编译不覆盖 PDF，所以 `at` 不变，
 * 这里显示的一直是最近一份成功的。
 *
 * 「代码 ↔ PDF」定位（M6c1）：换上一份 PDF 就把「怎么取位置、怎么显示」登记给 syncStore；双击页面跳回代码。
 * 定位要编译时记下的 SyncTeX。`canCompile`（S17d）：能编译的人服务端才给 SyncTeX，两样的门槛是同一档；
 * 凭分享链接看的人两样都没有——不登记、不接双击，论文结构点了只跳编辑器，空着时也不叫他去点「编译」
 */
export function PdfViewer({ paperId, at, canCompile }: { paperId: string; at: number | null; canCompile: boolean }) {
  const canSyncRef = useRef(canCompile)
  canSyncRef.current = canCompile
  const containerRef = useRef<HTMLDivElement>(null)
  const pagesRef = useRef<HTMLDivElement>(null)
  const instance = useRef<Instance | null>(null)
  const unregister = useRef<() => void>(() => {})
  const [ready, setReady] = useState(false)
  const [shown, setShown] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [percent, setPercent] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    let resize: ResizeObserver | null = null
    let settle = 0
    let detach = () => {}
    loadPdfjs()
      .then(({ viewer: pdfViewer }) => {
        const container = containerRef.current
        const pages = pagesRef.current
        if (cancelled || !container || !pages) return
        const eventBus = new pdfViewer.EventBus()
        const link = new pdfViewer.PDFLinkService({
          eventBus,
          // 论文里的网址在新窗口打开、不带来源：外站不该知道学生是从哪篇论文点过去的
          externalLinkTarget: pdfViewer.LinkTarget.BLANK,
          externalLinkRel: 'noopener noreferrer nofollow',
        })
        const viewer = new pdfViewer.PDFViewer({ container, viewer: pages, eventBus, linkService: link })
        link.setViewer(viewer)
        eventBus.on('scalechanging', ({ scale }: { scale: number }) => setPercent(Math.round(scale * 100)))
        const current: Instance = { viewer, link, eventBus, doc: null, scale: 'page-width' }
        instance.current = current
        // pdf.js 不会在容器变宽变窄时重算「适应宽度」：拖窗口、开关预览栏之后页面会溢出或留白。
        // 拖缝时容器每一帧都在变：停下来 150ms 再重排，不然 pdf.js 每一帧都要重画看得见的页
        resize = new ResizeObserver(() => {
          window.clearTimeout(settle)
          settle = window.setTimeout(() => {
            if (current.doc && PRESETS.has(current.scale) && container.clientWidth > 0) {
              viewer.currentScaleValue = current.scale
            }
          }, 150)
        })
        resize.observe(container)
        const onDoubleClick = (event: MouseEvent) => {
          if (!current.doc || !canSyncRef.current) return
          const spot = spotAt(viewer, event)
          if (!spot) return
          void useSyncStore
            .getState()
            .toCode(spot)
            .then((message) => {
              if (message) toast.warning(message)
            })
        }
        container.addEventListener('dblclick', onDoubleClick)
        detach = () => container.removeEventListener('dblclick', onDoubleClick)
        setReady(true)
      })
      .catch(() => {
        if (!cancelled) setError('预览组件没载下来，刷新页面再试')
      })
    return () => {
      cancelled = true
      resize?.disconnect()
      window.clearTimeout(settle)
      detach()
      unregister.current()
      // 文档本身没有 destroy：销毁它的加载任务，worker 里的数据才一起释放
      void instance.current?.doc?.loadingTask.destroy()
      instance.current = null
    }
  }, [])

  useEffect(() => {
    const current = instance.current
    const container = containerRef.current
    if (!ready || !current || !container || at === null) return
    let cancelled = false
    // 放进一个对象里：几个字段都在异步函数里赋值，清理函数里要读到最新的
    const run: { task: PDFDocumentLoadingTask | null; adopted: boolean; onInit: (() => void) | null } = {
      task: null,
      adopted: false,
      onInit: null,
    }

    async function load(current: Instance, container: HTMLDivElement, at: number) {
      const [{ lib }, data] = await Promise.all([loadPdfjs(), readBuildPdf(paperId)])
      if (cancelled) return
      run.task = lib.getDocument({ data, ...PDFJS_DOCUMENT_OPTIONS })
      const doc = await run.task.promise
      if (cancelled) return
      const previous = current.doc
      // 重编之后停在原来的位置：边改边看时，每编一次就跳回第一页是没法用的
      const keep = previous ? { top: container.scrollTop, left: container.scrollLeft } : null
      const onInit = () => {
        current.eventBus.off('pagesinit', onInit)
        if (container.clientWidth > 0) current.viewer.currentScaleValue = current.scale
        if (keep) {
          container.scrollTop = keep.top
          container.scrollLeft = keep.left
        }
      }
      run.onInit = onInit
      current.eventBus.on('pagesinit', onInit)
      run.adopted = true
      current.doc = doc
      current.viewer.setDocument(doc)
      current.link.setDocument(doc)
      void previous?.loadingTask.destroy()
      setShown(true)
      setError(null)
      // 定位认的是换上去的这一份。新的还在下载时不注销旧的：那时看着的仍是旧 PDF
      unregister.current()
      unregister.current = canSyncRef.current
        ? useSyncStore.getState().registerPdf({
            paperId,
            at,
            viewSpot: () => viewSpot(current.viewer, container),
            reveal: (hit) => reveal(current.viewer, container, hit),
          })
        : () => {}
    }

    setBusy(true)
    load(current, container, at)
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'PDF 没打开，再编译一次试试')
      })
      .finally(() => {
        if (!cancelled) setBusy(false)
      })
    return () => {
      cancelled = true
      if (run.onInit) current.eventBus.off('pagesinit', run.onInit)
      // 还没换上去的那份文档没人管了，连同 worker 里的数据一起丢掉；换上去的由下一次或卸载时销毁
      if (!run.adopted) void run.task?.destroy()
    }
  }, [ready, paperId, at])

  const zoom = (to: number | 'page-width') => {
    const current = instance.current
    if (!current?.doc) return
    current.scale = to === 'page-width' ? to : String(Math.min(4, Math.max(0.25, current.viewer.currentScale * to)))
    current.viewer.currentScaleValue = current.scale
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center gap-0.5 border-b px-2 py-1">
        <Button size="icon-sm" variant="ghost" title="缩小" disabled={!shown} onClick={() => zoom(1 / 1.2)}>
          <Minus />
        </Button>
        <span className="w-12 text-center font-mono text-xs text-muted-foreground">
          {percent === null ? '—' : `${percent}%`}
        </span>
        <Button size="icon-sm" variant="ghost" title="放大" disabled={!shown} onClick={() => zoom(1.2)}>
          <Plus />
        </Button>
        <Button size="icon-sm" variant="ghost" title="适应宽度" disabled={!shown} onClick={() => zoom('page-width')}>
          <MoveHorizontal />
        </Button>
        <div className="flex-1" />
        {busy && <span className="text-xs text-muted-foreground">载入中…</span>}
        {error && !busy && (
          <span className="truncate text-xs text-destructive" title={error}>
            {error}
          </span>
        )}
      </div>
      <div className="relative min-h-0 flex-1 bg-muted/50">
        <div ref={containerRef} className="absolute inset-0 overflow-auto">
          <div ref={pagesRef} className="pdfViewer" />
        </div>
        {!shown && (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">
            {at === null
              ? canCompile
                ? '还没有编译成功过。点「编译」或按 Ctrl+S'
                : '还没有编译成功过。有人编译之后，这里就有 PDF。'
              : busy
                ? '载入中…'
                : null}
          </div>
        )}
      </div>
    </div>
  )
}
