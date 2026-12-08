import { create } from 'zustand'
import type { BuildTrigger, BuildView } from '@/lib/api'
import { paperApi } from '@/lib/api/papers'
import { wasInterrupted } from '@/lib/paper/build'

/**
 * 打开着的那篇论文的编译状态。
 *
 * **和 paperStore 分开**：编译中每秒拉一次状态，放在一起会让文件树跟着每秒重渲染。
 * PDF 的字节也不进来：阅读器自己看 `pdf.at` 变没变去拉，store 只管「有没有、是哪一刻的」。
 *
 * `compile` 是唯一的入口，多频繁地调都安全（服务端会合并同一篇在等的请求）。以后加自动编译，
 * 只是在别处按防抖多调它几次，这里不用改。
 */
interface BuildState {
  paperId: string | null
  view: BuildView | null
  /** 预览栏开着没有。记在本机：大多数人要么一直开着、要么一直关着 */
  paneOpen: boolean
  tab: 'pdf' | 'issues' | 'log' | 'comments'
  /** 我点编译时服务端记下的请求时刻。用它认出「任务被中断了」 */
  awaitingSince: number | null
  requesting: boolean
  interrupted: boolean

  attach: (paperId: string) => void
  detach: () => void
  refresh: () => Promise<void>
  compile: (options?: { trigger?: BuildTrigger }) => Promise<void>
  setPane: (open: boolean) => void
  setTab: (tab: BuildState['tab']) => void
}

const PANE_KEY = 'nes-modeling-build-pane'

function readPane(): boolean {
  try {
    return localStorage.getItem(PANE_KEY) !== '0'
  } catch {
    return true
  }
}

function writePane(open: boolean): void {
  try {
    localStorage.setItem(PANE_KEY, open ? '1' : '0')
  } catch {
    /* 隐私模式之类存不了，就只在这一次会话里记着 */
  }
}

export const useBuildStore = create<BuildState>((set, get) => ({
  paperId: null,
  view: null,
  paneOpen: readPane(),
  tab: 'pdf',
  awaitingSince: null,
  requesting: false,
  interrupted: false,

  attach: (paperId) => {
    if (get().paperId === paperId) return
    set({ paperId, view: null, tab: 'pdf', awaitingSince: null, requesting: false, interrupted: false })
    void get()
      .refresh()
      .catch(() => {})
  },

  detach: () => set({ paperId: null, view: null, awaitingSince: null, requesting: false, interrupted: false }),

  refresh: async () => {
    const paperId = get().paperId
    if (!paperId) return
    const { build } = await paperApi.build(paperId)
    // 请求在路上的时候切到了别的论文：这份结果不是它的
    if (get().paperId !== paperId) return
    const awaitingSince = get().awaitingSince
    if (build.live) {
      set({ view: build })
      return
    }
    const mine = awaitingSince !== null && build.last !== null && build.last.finishedAt >= awaitingSince
    set({
      view: build,
      awaitingSince: null,
      interrupted: get().interrupted || wasInterrupted(awaitingSince, build),
      // 我点的那次编完了：成功就看 PDF，没编成直接看问题清单。队友点的编译不去切标签
      ...(mine ? { tab: build.last!.status === 'ok' ? ('pdf' as const) : ('issues' as const) } : {}),
    })
  },

  compile: async ({ trigger = 'manual' } = {}) => {
    const paperId = get().paperId
    if (!paperId) return
    // 编译中已经排好了「完了再编一次」：再发也只是并进去，省一个请求
    if (get().view?.live?.again) return
    set({ requesting: true, interrupted: false })
    try {
      const { build } = await paperApi.compile(paperId, trigger)
      if (get().paperId !== paperId) return
      set({ view: build, awaitingSince: build.live?.requestedAt ?? null })
      // 手动点的编译是想看结果：预览栏关着就打开。自动编译不去动它
      if (trigger === 'manual' && !get().paneOpen) get().setPane(true)
    } finally {
      set({ requesting: false })
    }
  },

  setPane: (open) => {
    writePane(open)
    set({ paneOpen: open })
  },

  setTab: (tab) => set({ tab }),
}))
