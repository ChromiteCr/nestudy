import { buildOutline, type OutlineEntry } from './outline'

/**
 * 文件栏「结构」的数据（M6h）：哪几个文件的文字要去服务器读、什么时候重读、编辑器里的字什么时候算数。
 *
 * 纯逻辑，读取函数和定时器从外面传进来：`src/lib/api` 一载入就要读 import.meta.env，Node 的测试里载不进来，
 * 所以放在这里测，store（src/stores/outlineStore.ts）只是一层壳。
 *
 * 几条规矩：
 * - 正开着的文件以编辑器为准，但要等它和服务器同步过：本机 IndexedDB 里那份可能是好几天前的；
 * - 别的文件只在论文详情（15 秒拉一次）里的 updatedAt 比手上这份新时才重读，一次最多读 3 个；
 * - 只读用得到的文件（从主文件顺着引用走得到的），读失败的等下一轮详情再试，不原地重试；
 * - 编辑器关掉时留下它最后的字，记上当时详情里的时刻：记成「不知道」的话，下一轮会读回服务器上还没存盘的旧稿，
 *   刚写的标题会闪一下又回来；
 * - 读回来之前那个文件又被编辑器接管、或者关掉过，这份结果作废。
 */

export interface SyncFile {
  id: string
  path: string
  kind: 'text' | 'asset'
  updatedAt: number
}

export interface LiveSource {
  fileId: string
  /** 编辑器里现在的全文 */
  text: () => string
  /** 和服务器同步过 */
  ready: () => boolean
}

export interface OutlineItem extends OutlineEntry {
  fileId: string
}

export interface OutlineView {
  items: OutlineItem[]
  /**
   * 第一次还没读全：界面上显示「读取中」。读一半就列出来的话，后面的文件先到、前面的后到，编号会跳几下。
   * 读全过一次之后不再回到读取中：后来新加一个 \input，结构里就地补上
   */
  loading: boolean
  mainMissing: boolean
  mainPath: string
  /** 用得到、但这一轮没读到的文件数 */
  failed: number
}

export interface OutlineSyncOptions {
  fetchText: (fileId: string) => Promise<{ text: string; updatedAt: number | null }>
  onChange: (view: OutlineView) => void
  /** 编辑器每改一次字等多久再算 */
  debounceMs?: number
  concurrency?: number
  setTimer?: (fn: () => void, ms: number) => unknown
  clearTimer?: (handle: unknown) => void
}

export const EMPTY_OUTLINE: OutlineView = { items: [], loading: true, mainMissing: false, mainPath: '', failed: 0 }

export class OutlineSync {
  private files: SyncFile[] = []
  private mainPath = ''
  private readonly cache = new Map<string, { text: string; version: number }>()
  /** 每个文件的代数：编辑器接管、放手时加一，读回来的结果代数对不上就作废 */
  private readonly generation = new Map<string, number>()
  private readonly inflight = new Set<string>()
  private readonly failed = new Set<string>()
  private queue: string[] = []
  private running = 0
  private live: LiveSource | null = null
  private timer: unknown = null
  private signature = ''
  private disposed = false
  /** 读全过一次了 */
  private settled = false
  private current: OutlineView = EMPTY_OUTLINE
  private readonly debounceMs: number
  private readonly concurrency: number
  private readonly setTimer: (fn: () => void, ms: number) => unknown
  private readonly clearTimer: (handle: unknown) => void

  private readonly options: OutlineSyncOptions

  constructor(options: OutlineSyncOptions) {
    this.options = options
    this.debounceMs = options.debounceMs ?? 300
    this.concurrency = options.concurrency ?? 3
    this.setTimer = options.setTimer ?? ((fn, ms) => setTimeout(fn, ms))
    this.clearTimer = options.clearTimer ?? ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>))
  }

  view(): OutlineView {
    return this.current
  }

  /** 论文详情到了（主文件、文件列表、每个文件的时刻）。读失败的文件在这时候重试 */
  setDetail(mainPath: string, files: readonly SyncFile[]): void {
    if (this.disposed) return
    this.mainPath = mainPath
    this.files = files.filter((f) => f.kind === 'text')
    const ids = new Set(this.files.map((f) => f.id))
    for (const id of [...this.cache.keys()]) if (!ids.has(id)) this.cache.delete(id)
    this.failed.clear()
    this.recompute()
  }

  /** 编辑器登记自己。返回放手的函数，要在编辑器销毁之前调：放手时还要取最后一份字 */
  attachLive(source: LiveSource): () => void {
    this.bump(source.fileId)
    this.live = source
    this.recompute()
    return () => {
      if (this.live !== source) return
      if (!this.disposed && source.ready()) {
        const version = this.files.find((f) => f.id === source.fileId)?.updatedAt ?? 0
        this.cache.set(source.fileId, { text: source.text(), version })
      }
      this.bump(source.fileId)
      this.live = null
      this.recompute()
    }
  }

  /** 编辑器里的字变了、或者刚同步完：停一会儿再算 */
  liveChanged(): void {
    if (this.disposed) return
    if (this.timer !== null) this.clearTimer(this.timer)
    this.timer = this.setTimer(() => {
      this.timer = null
      this.recompute()
    }, this.debounceMs)
  }

  dispose(): void {
    this.disposed = true
    if (this.timer !== null) this.clearTimer(this.timer)
    this.timer = null
    this.queue = []
  }

  private bump(fileId: string): void {
    this.generation.set(fileId, (this.generation.get(fileId) ?? 0) + 1)
  }

  private liveText(fileId: string): string | undefined {
    const live = this.live
    return live && live.fileId === fileId && live.ready() ? live.text() : undefined
  }

  private recompute(): void {
    if (this.disposed || !this.mainPath) return
    const byPath = new Map(this.files.map((f) => [f.path, f]))
    const result = buildOutline({
      mainPath: this.mainPath,
      exists: (path) => byPath.has(path),
      text: (path) => {
        const file = byPath.get(path)
        if (!file) return undefined
        return this.liveText(file.id) ?? this.cache.get(file.id)?.text
      },
    })

    for (const path of result.wanted) this.enqueue(byPath.get(path)!)
    for (const path of result.used) {
      const file = byPath.get(path)!
      const cached = this.cache.get(file.id)
      // 只在服务器上那份比手上的新时重读：手上的可能比详情还新（读的时候服务器刚存过盘）
      if (cached && cached.version < file.updatedAt && this.liveText(file.id) === undefined) this.enqueue(file)
    }
    this.pump()

    const items = result.entries.map((entry) => ({ ...entry, fileId: byPath.get(entry.path)!.id }))
    const pending = result.wanted.some((path) => this.inflight.has(byPath.get(path)!.id) || this.queue.includes(byPath.get(path)!.id))
    if (!pending) this.settled = true
    const view: OutlineView = {
      items,
      loading: !this.settled,
      mainMissing: result.mainMissing,
      mainPath: this.mainPath,
      failed: result.wanted.filter((path) => this.failed.has(byPath.get(path)!.id)).length,
    }
    this.emit(view)
  }

  private enqueue(file: SyncFile): void {
    if (this.inflight.has(file.id) || this.failed.has(file.id) || this.queue.includes(file.id)) return
    this.queue.push(file.id)
  }

  private pump(): void {
    while (!this.disposed && this.running < this.concurrency && this.queue.length > 0) {
      const fileId = this.queue.shift()!
      const file = this.files.find((f) => f.id === fileId)
      if (!file) continue
      this.running++
      this.inflight.add(fileId)
      const generation = this.generation.get(fileId) ?? 0
      // 服务器没回时刻（旧版本）就用发请求时详情里的
      const asked = file.updatedAt
      let request: Promise<{ text: string; updatedAt: number | null }>
      try {
        request = this.options.fetchText(fileId)
      } catch (error) {
        request = Promise.reject(error)
      }
      request
        .then(
          ({ text, updatedAt }) => {
            if (this.disposed || (this.generation.get(fileId) ?? 0) !== generation) return
            this.cache.set(fileId, { text, version: updatedAt ?? asked })
            this.failed.delete(fileId)
          },
          () => {
            if (!this.disposed) this.failed.add(fileId)
          },
        )
        .finally(() => {
          this.running--
          this.inflight.delete(fileId)
          if (this.disposed) return
          this.pump()
          this.recompute()
        })
    }
  }

  private emit(view: OutlineView): void {
    // 编辑器里每停手一次就算一遍，条目没变就不通知：结构那一栏不该跟着打字一直重画
    const signature = JSON.stringify([
      view.loading,
      view.mainMissing,
      view.mainPath,
      view.failed,
      view.items.map((i) => [i.fileId, i.kind, i.level, i.depth, i.number, i.title, i.line, i.lineText, i.pdfLine, i.endLine, i.bibliography]),
    ])
    if (signature === this.signature) return
    this.signature = signature
    this.current = view
    this.options.onChange(view)
  }
}
