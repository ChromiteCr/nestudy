import { create } from 'zustand'
import { readPaperFileText } from '@/lib/api/files'
import { EMPTY_OUTLINE, OutlineSync, type LiveSource, type OutlineView } from '@/lib/paper/outline-sync'
import { usePaperStore } from './paperStore'

/**
 * 文件栏「结构」的 store（M6h）。规矩都在 outline-sync.ts，这里只把论文详情、编辑器、界面接上去。
 *
 * **只在结构那一栏展开时工作**（attach 到 detach 之间）：折起来一个文件也不读。
 * 编辑器登记的是取字的函数（和 syncStore、assistStore 一样登记函数不登记状态），
 * 结构那一栏开没开都登记：展开的那一刻就用得上编辑器里的字，不必先去服务器读一份旧的。
 */

let sync: OutlineSync | null = null
let live: LiveSource | null = null
/** 当前这份 sync 上、当前这个编辑器的登记；两边谁换了都要先放手 */
let release: (() => void) | null = null

function letGo(): void {
  release?.()
  release = null
}

interface OutlineState {
  view: OutlineView
  /** 结构那一栏展开时调，返回收起时调的函数 */
  attach: (paperId: string) => () => void
}

export const useOutlineStore = create<OutlineState>((set) => ({
  view: EMPTY_OUTLINE,

  attach: (paperId) => {
    letGo()
    sync?.dispose()
    const instance = new OutlineSync({
      fetchText: (fileId) => readPaperFileText(paperId, fileId),
      onChange: (view) => {
        if (sync === instance) set({ view })
      },
    })
    sync = instance
    set({ view: EMPTY_OUTLINE })
    if (live) release = instance.attachLive(live)

    const push = (detail: ReturnType<typeof usePaperStore.getState>['detail']) => {
      if (detail?.paper.id === paperId) instance.setDetail(detail.paper.mainPath, detail.files)
    }
    push(usePaperStore.getState().detail)
    const unsubscribe = usePaperStore.subscribe((state, prev) => {
      if (state.detail !== prev.detail) push(state.detail)
    })

    return () => {
      unsubscribe()
      if (sync !== instance) return
      letGo()
      instance.dispose()
      sync = null
      set({ view: EMPTY_OUTLINE })
    }
  },
}))

/**
 * 编辑器登记取字的函数。changed：字变了、或者刚和服务器同步完；
 * release：编辑器要拆了，**在销毁之前调**——放手时还要取最后一份字留给结构
 */
export function registerOutlineSource(source: LiveSource): { changed: () => void; release: () => void } {
  letGo()
  live = source
  if (sync) release = sync.attachLive(source)
  return {
    changed: () => {
      if (live === source) sync?.liveChanged()
    },
    release: () => {
      if (live !== source) return
      letGo()
      live = null
    },
  }
}
