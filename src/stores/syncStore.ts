import { create } from 'zustand'
import { readBuildSynctex } from '@/lib/api/files'
import {
  forwardBibliography,
  forwardRange,
  forwardSearch,
  inverseSearch,
  parseSynctex,
  type ForwardHit,
  type SyncTex,
} from '@/lib/paper/synctex'
import { usePaperStore } from './paperStore'

/**
 * 「代码 ↔ PDF」互相定位（M6c1），仿 Overleaf：编辑器和预览栏之间一对箭头，双击 PDF 也跳回代码。
 *
 * 编辑器、PDF 阅读器、箭头是三个互不包含的组件：编辑器和阅读器各自把「怎么取位置、怎么显示」登记在这里，
 * 箭头只管调。**登记的是函数不是状态**：光标每动一下、PDF 每滚一下，都不必通知谁、让谁重渲染。
 * 解析好的 SyncTeX 按「论文 + PDF 时刻」缓存一份，重编之后自然换掉。
 *
 * M6h 起文件栏的「结构」也从这里显示到 PDF 上（revealSource）：给的是一节的范围、或者「参考文献」，
 * 不是光标所在的那一行。连着点几下只认最后一下：前一下的 SyncTeX 可能还在下载，晚到了不该把 PDF 拽回去。
 */

/** 要显示到 PDF 上的源码位置 */
export type SourceTarget =
  /** 光标所在的那一行（「→」）：这一行没印东西就找最近的一行 */
  | { kind: 'line'; path: string; line: number }
  /** 论文结构里的一节：只在这几行里找，找不到就说还没编进去 */
  | { kind: 'range'; path: string; from: number; to: number }
  /** bibtex 的参考文献：标题是从 .bbl 排出来的，先去那里找，找不到再按范围 */
  | { kind: 'bibliography'; path: string; from: number; to: number }

/** PDF 上的一点：第几页（从 1 数），从页面左上角量的 bp */
export interface PdfSpot {
  page: number
  x: number
  y: number
}

export interface PdfHandle {
  paperId: string
  /** 正显示的那份 PDF 的时刻 */
  at: number
  /** 可见区域顶上往下一英寸那一点：Overleaf 的「←」就是从这里出发 */
  viewSpot: () => PdfSpot | null
  /** 滚到那里，把那几块闪一下 */
  reveal: (hit: ForwardHit) => void
}

export interface EditorHandle {
  fileId: string
  /** 文件可能在编辑器开着时被改名：取的时候再读 */
  path: () => string
  line: () => number
}

let pdf: PdfHandle | null = null
let editor: EditorHandle | null = null
let cache: { key: string; data: Promise<SyncTex> } | null = null
/** 第几次显示到 PDF 上：只认最后一次 */
let revealSeq = 0

function load(paperId: string, at: number): Promise<SyncTex> {
  const key = `${paperId}:${at}`
  if (cache?.key !== key) {
    const data = readBuildSynctex(paperId, at).then((text) => parseSynctex(text))
    cache = { key, data }
    // 失败的不缓存：重编一次、或者等新 PDF 载入之后再点，要能重新去取
    data.catch(() => {
      if (cache?.key === key) cache = null
    })
  }
  return cache.data
}

const messageOf = (error: unknown) => (error instanceof Error && error.message ? error.message : '没定位成，稍后再试。')

interface SyncState {
  busy: boolean
  /** 返回注销的函数；只注销自己登记的那一个，后来者登记的不受影响 */
  registerPdf: (handle: PdfHandle) => () => void
  registerEditor: (handle: EditorHandle) => () => void
  /** 预览栏里已经有一份 PDF 载好了 */
  pdfReady: () => boolean
  /** 先把 SyncTeX 取下来：鼠标移进论文结构时调，点第一下就不用等 */
  preload: () => void
  /** 源码的某个位置显示到 PDF 上。返回要提示的话，成功（或者被后一次顶掉）时为 null */
  revealSource: (target: SourceTarget) => Promise<string | null>
  /** 编辑器光标所在的那一行显示到 PDF 上。返回要提示的话，成功时为 null */
  toPdf: () => Promise<string | null>
  /** PDF 上这一点跳到代码；不给点就从可见区域顶上出发 */
  toCode: (spot?: PdfSpot) => Promise<string | null>
}

export const useSyncStore = create<SyncState>((set, get) => ({
  busy: false,

  registerPdf: (handle) => {
    pdf = handle
    return () => {
      if (pdf === handle) pdf = null
    }
  },

  registerEditor: (handle) => {
    editor = handle
    return () => {
      if (editor === handle) editor = null
    }
  },

  pdfReady: () => pdf !== null,

  preload: () => {
    if (pdf) void load(pdf.paperId, pdf.at).catch(() => {})
  },

  revealSource: async (target) => {
    const pane = pdf
    if (!pane) return '预览里还没有 PDF：先编译一次。'
    const seq = ++revealSeq
    set({ busy: true })
    try {
      const sync = await load(pane.paperId, pane.at)
      // 等的时候又点了别处，或者换上了新的 PDF：这一次作废
      if (seq !== revealSeq || pdf !== pane) return null
      const hit =
        target.kind === 'line'
          ? forwardSearch(sync, target.path, target.line)
          : ((target.kind === 'bibliography' ? forwardBibliography(sync) : null) ??
            forwardRange(sync, target.path, target.from, target.to))
      if (!hit) {
        return target.kind === 'line'
          ? `PDF 里找不到 ${target.path} 的内容：它可能没被编进去，或者是这次编译之后才建的。`
          : 'PDF 里还没有这一节：编译一次再看。'
      }
      pane.reveal(hit)
      return null
    } catch (error) {
      return seq === revealSeq ? messageOf(error) : null
    } finally {
      if (seq === revealSeq) set({ busy: false })
    }
  },

  toPdf: async () => {
    if (!pdf) return '预览里还没有 PDF：先编译一次。'
    const source = editor
    if (!source) return '先在编辑器里打开一个 .tex 文件，把光标放到要找的那一行。'
    return get().revealSource({ kind: 'line', path: source.path(), line: source.line() })
  },

  toCode: async (spot) => {
    const target = pdf
    if (!target) return '预览里还没有 PDF：先编译一次。'
    const where = spot ?? target.viewSpot()
    if (!where) return 'PDF 还没载入完。'
    set({ busy: true })
    try {
      const sync = await load(target.paperId, target.at)
      const files = usePaperStore.getState().detail?.files ?? []
      const texts = new Set(files.filter((f) => f.kind === 'text').map((f) => f.path))
      // 编译之后删掉的文件跳不过去：退到同一行里别的记录，或者 \input 它的那一行
      const hit = inverseSearch(sync, where.page, where.x, where.y, (path) => texts.has(path))
      if (!hit) return '这个位置对不上源码里的哪一行。'
      const file = files.find((f) => f.path === hit.path)
      if (!file) return `对应的文件 ${hit.path} 已经不在了。`
      usePaperStore.getState().jumpTo(file.id, hit.line)
      return null
    } catch (error) {
      return messageOf(error)
    } finally {
      set({ busy: false })
    }
  },
}))
