import { create } from 'zustand'
import {
  ApiError,
  type PaperStateView,
  type RestoreSummary,
  type SnapshotDetailView,
  type SnapshotListView,
  type SnapshotView,
} from '@/lib/api'
import { readPaperText } from '@/lib/api/files'
import { paperApi } from '@/lib/api/papers'

/**
 * 打开着的那篇论文的历史版本。
 *
 * 和 paperStore 分开，理由同 buildStore：版本列表、版本详情只在历史模式里用，放进 paperStore 会让文件树跟着重渲染。
 * **文字不进 store**，按内容哈希缓存在模块里：同一段文字在很多个版本里一模一样，点来点去不该重复下载，
 * 也不该因为缓存变了让界面重渲染。
 */

/** 文字缓存最多放多少字符。一篇论文的正文几万到几十万字符，这个数够来回比较十几个版本 */
const TEXT_CACHE_CHARS = 8_000_000
const texts = new Map<string, string>()
const inflight = new Map<string, Promise<string>>()
let cachedChars = 0

function remember(hash: string, text: string): void {
  if (texts.has(hash)) return
  texts.set(hash, text)
  cachedChars += text.length
  // Map 按插入顺序迭代：最早放进来的先扔
  for (const [oldest, value] of texts) {
    if (cachedChars <= TEXT_CACHE_CHARS || texts.size <= 1) break
    texts.delete(oldest)
    cachedChars -= value.length
  }
}

/** 服务端说了原因就用它的；断网这类没有原因的，用调用处给的说法 */
const messageOf = (error: unknown, fallback: string) => (error instanceof ApiError ? error.message : fallback)

/** 版本列表里排在它后面（更旧）的那一个：「这一版改了什么」就是和它比 */
export function previousOf(list: SnapshotListView | null, snapshotId: string | null): string | null {
  if (!list || !snapshotId) return null
  const index = list.snapshots.findIndex((s) => s.id === snapshotId)
  return index >= 0 ? (list.snapshots[index + 1]?.id ?? null) : null
}

interface HistoryState {
  paperId: string | null
  list: SnapshotListView | null
  loading: boolean
  /** 版本列表本身读不出来 */
  error: string | null
  /**
   * 选中的版本、拿来比的那一版或者现在的论文没读出来。界面据此显示出错和「重试」：
   * 不记下来的话，文件树会一直转圈，中间一栏退回「在右边选一个版本」，看不出出了错
   */
  loadError: string | null
  /** 版本树上看全部，还是只看命名的 */
  filter: 'all' | 'named'
  selectedId: string | null
  /** 这一版和它的上一版比，还是和现在的论文比 */
  compare: 'previous' | 'current'
  details: Record<string, SnapshotDetailView>
  current: PaperStateView | null
  selectedPath: string | null

  open: (paperId: string) => Promise<void>
  close: () => void
  /** 存版本、改名、删除、恢复之后顺手刷新。不往外抛：刷新失败不等于刚才那个操作没成，失败记在 loadError */
  refresh: () => Promise<void>
  select: (snapshotId: string) => Promise<void>
  setFilter: (filter: 'all' | 'named') => void
  setCompare: (compare: 'previous' | 'current') => Promise<void>
  selectPath: (path: string | null) => void
  loadCurrent: () => Promise<PaperStateView | null>
  /** 出错之后重来：重新拉版本列表、选中的版本和要比的那一边 */
  retry: () => Promise<void>
  text: (hash: string) => Promise<string>
  /** 编辑模式的顶栏也能存版本，那时历史没打开：所以要传论文 id */
  saveVersion: (paperId: string, name: string) => Promise<SnapshotView>
  rename: (snapshotId: string, name: string) => Promise<void>
  remove: (snapshotId: string) => Promise<void>
  restore: (snapshotId: string, path: string | null) => Promise<RestoreSummary>
}

export const useHistoryStore = create<HistoryState>((set, get) => ({
  paperId: null,
  list: null,
  loading: false,
  error: null,
  loadError: null,
  filter: 'all',
  selectedId: null,
  compare: 'previous',
  details: {},
  current: null,
  selectedPath: null,

  open: async (paperId) => {
    set({
      paperId,
      list: null,
      loading: true,
      error: null,
      loadError: null,
      filter: 'all',
      selectedId: null,
      compare: 'previous',
      details: {},
      current: null,
      selectedPath: null,
    })
    let newest: SnapshotView | undefined
    try {
      const list = await paperApi.snapshots(paperId)
      if (get().paperId !== paperId) return
      set({ list, loading: false })
      newest = list.snapshots[0]
    } catch (error) {
      if (get().paperId === paperId) set({ loading: false, error: messageOf(error, '历史读不出来') })
      return
    }
    // 最新那一版读不出来时 select 自己记下 loadError，界面上有重试
    if (newest) await get().select(newest.id).catch(() => {})
  },

  close: () =>
    set({ paperId: null, list: null, details: {}, current: null, selectedId: null, selectedPath: null, error: null, loadError: null }),

  refresh: async () => {
    const paperId = get().paperId
    if (!paperId) return
    set({ loadError: null })
    try {
      const list = await paperApi.snapshots(paperId)
      if (get().paperId !== paperId) return
      // 版本内容不会变，但名字和种类会（改名、自动升级成命名）：详情里带着版本信息，一起丢掉重拉
      const selected = list.snapshots.some((s) => s.id === get().selectedId) ? get().selectedId : (list.snapshots[0]?.id ?? null)
      set({ list, details: {}, current: null })
      if (selected) await get().select(selected)
      else set({ selectedId: null })
    } catch (error) {
      // select 失败时已经记下了更具体的说法，别盖掉
      if (get().paperId === paperId && !get().loadError) set({ loadError: messageOf(error, '版本列表没刷新出来') })
    }
  },

  select: async (snapshotId) => {
    const { paperId, list } = get()
    if (!paperId || !list) return
    set({ selectedId: snapshotId, loadError: null })
    const wanted = [snapshotId, previousOf(list, snapshotId)].filter((id): id is string => !!id)
    try {
      await Promise.all(
        wanted.map(async (id) => {
          if (get().details[id]) return
          const detail = await paperApi.snapshot(paperId, id)
          if (get().paperId !== paperId) return
          set((s) => ({ details: { ...s.details, [id]: detail } }))
        }),
      )
      if (get().compare === 'current' && !get().current) await get().loadCurrent()
    } catch (error) {
      // 只记最后点的那个版本的错：先点 A 再点 B，A 慢慢失败了，不该盖住已经读出来的 B
      if (get().paperId === paperId && get().selectedId === snapshotId) {
        set({ loadError: messageOf(error, '这个版本读不出来') })
      }
      throw error
    }
  },

  setFilter: (filter) => set({ filter }),

  setCompare: async (compare) => {
    set({ compare })
    // 缺什么补什么：select 只拉还没有的版本详情，要和现在比时再拉现在的论文，出错记在 loadError
    const selectedId = get().selectedId
    if (selectedId) await get().select(selectedId)
  },

  selectPath: (path) => set({ selectedPath: path }),

  loadCurrent: async () => {
    const paperId = get().paperId
    if (!paperId) return null
    const current = await paperApi.paperState(paperId)
    if (get().paperId !== paperId) return null
    set({ current })
    return current
  },

  retry: async () => {
    const paperId = get().paperId
    if (!paperId) return
    if (get().list) await get().refresh()
    else await get().open(paperId)
  },

  text: (hash) => {
    const cached = texts.get(hash)
    if (cached !== undefined) return Promise.resolve(cached)
    const paperId = get().paperId
    if (!paperId) return Promise.reject(new Error('历史没打开'))
    let pending = inflight.get(hash)
    if (!pending) {
      pending = readPaperText(paperId, hash)
        .then((text) => {
          remember(hash, text)
          return text
        })
        .finally(() => inflight.delete(hash))
      inflight.set(hash, pending)
    }
    return pending
  },

  saveVersion: async (paperId, name) => {
    const { snapshot } = await paperApi.saveVersion(paperId, name)
    if (get().paperId === paperId) {
      await get().refresh()
      // 版本已经存上了：选中它读不出来时界面上有重试，不算存失败
      await get().select(snapshot.id).catch(() => {})
    }
    return snapshot
  },

  rename: async (snapshotId, name) => {
    const paperId = get().paperId
    if (!paperId) return
    await paperApi.renameVersion(paperId, snapshotId, name)
    await get().refresh()
  },

  remove: async (snapshotId) => {
    const paperId = get().paperId
    if (!paperId) return
    await paperApi.deleteVersion(paperId, snapshotId)
    await get().refresh()
  },

  restore: async (snapshotId, path) => {
    const paperId = get().paperId
    if (!paperId) throw new Error('历史没打开')
    const { restored } = await paperApi.restoreVersion(paperId, snapshotId, path)
    await get().refresh()
    return restored
  },
}))
