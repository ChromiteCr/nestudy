import { create } from 'zustand'
import type { PaperFileView, PaperLimits, PaperMembersView, PaperView, TierLimits } from '@/lib/api'
import { uploadPaperFile } from '@/lib/api/files'
import { paperApi } from '@/lib/api/papers'
import type { PaperPreset } from '@/lib/paper/presets'
import { useAccountStore } from './accountStore'

/**
 * 论文工作台的状态：我能打开的论文、正打开的那一篇、选中的文件（S17d，从 nes modeling 搬来）。
 *
 * **文本文件的正文不在这里。** 它们是 Yjs 文档，由编辑器通过协同服务同步；
 * 这个 store 只管「有哪些文件」这件事本身。两者分开，是因为正文每敲一个字都在变，
 * 而文件列表只在建、改名、删的时候变——放在一个 store 里，每个字都会让文件树重渲染。
 *
 * 和 nes modeling 不同的地方：论文不再按队伍分组（M7b 起论文不必挂队伍），列表是「我能打开的全部」，
 * 每篇带着我在里面的身份；建论文有两条路——每人一篇免费的，或者用兑换码开一篇全权限的
 */

/** 新论文从哪来：自己那篇免费名额，或者一个兑换码 */
export type PaperSource = { kind: 'free' } | { kind: 'code'; code: string }

export interface PaperDetailState {
  paper: PaperView
  files: PaperFileView[]
  /** 这篇论文档位的编译时限和人数 */
  tierLimits: TierLimits
}

interface PaperState {
  papers: PaperView[]
  /** 容量上限。列表给的是全权限那一档，打开一篇之后换成那篇的 */
  limits: PaperLimits | null
  loaded: boolean
  openPaperId: string | null
  detail: PaperDetailState | null
  selectedFileId: string | null
  /** 请编辑器跳到某个文件的某一行（点了问题清单里的一条）。编辑器跳完就清掉 */
  pendingJump: PendingJump | null
  /** 逐行作者那道竖条开着没。放在这里是因为开关在标题栏，编辑器在另一棵子树里 */
  blame: boolean
  /**
   * 打开着的那篇有谁（M7b 的成员接口）。光标上的名字和颜色、「谁写的」那道竖条、成员对话框都从这里取。
   * 凭分享链接看的人取不到，是 null
   */
  members: PaperMembersView | null

  load: () => Promise<void>
  open: (paperId: string) => Promise<void>
  close: () => void
  select: (fileId: string) => void
  jumpTo: (fileId: string, line: number, options?: JumpOptions) => void
  clearJump: () => void
  toggleBlame: () => void
  refreshDetail: () => Promise<void>
  /** 重新取成员名单。取不到（凭链接看的人）不报错，留 null */
  loadMembers: () => Promise<void>
  /** 建一篇新论文，返回 id。preset：从哪个预设建，不给是基础骨架 */
  createPaper: (source: PaperSource, title: string, preset?: PaperPreset) => Promise<string>
  updatePaper: (patch: { title?: string; engine?: PaperView['engine']; mainPath?: string }) => Promise<void>
  /** 哪一篇都能删，不只是打开着的那篇：论文首页里也有删除 */
  deletePaper: (paperId: string, confirm: string) => Promise<void>
  createFile: (path: string) => Promise<void>
  renameFile: (fileId: string, path: string) => Promise<void>
  deleteFile: (fileId: string) => Promise<void>
  /** 逐个串行上传。一个失败不牵连其余，返回失败的那些 */
  uploadFiles: (items: { path: string; file: Blob }[]) => Promise<{ path: string; message: string }[]>
  /** 从 Overleaf 的 zip 导入成一篇新论文。传到一半失败的文件列出来，论文留着 */
  importPaper: (
    source: PaperSource,
    input: ImportInput,
    onProgress?: (done: number, total: number) => void,
  ) => Promise<{ paperId: string; failed: { path: string; message: string }[] }>
  /** 退出登录：上一个人的论文不留在内存里 */
  reset: () => void
}

export interface JumpOptions {
  /**
   * 那一行的原文（点论文结构时给）：别的文件是从服务器读的，可能晚几秒、行号差几行，
   * 编辑器按原文在附近再对一次位置，对不上才用行号
   */
  text?: string
  /** 跳过去放在哪儿：标题放顶上，问题清单里的一行放正中 */
  align?: 'center' | 'start'
}

export interface PendingJump extends JumpOptions {
  fileId: string
  line: number
}

export interface ImportInput {
  title: string
  engine: PaperView['engine']
  mainPath: string | null
  /** 要传时才读：一次把 200MB 的图都读进内存没必要 */
  files: { path: string; load: () => Promise<Blob> }[]
}

const EMPTY = {
  papers: [] as PaperView[],
  limits: null,
  loaded: false,
  openPaperId: null,
  detail: null,
  selectedFileId: null,
  pendingJump: null,
  blame: false,
  members: null,
}

function create_(source: PaperSource, title: string, template: false | PaperPreset) {
  return source.kind === 'free'
    ? paperApi.createFreePaper(title, { template })
    : paperApi.redeemCode(source.code, title, { template })
}

export const usePaperStore = create<PaperState>((set, get) => ({
  ...EMPTY,

  load: async () => {
    const { papers, limits } = await paperApi.papers()
    // 打开着一篇时，上限留着那篇自己的：列表给的是全权限那一档
    set((s) => ({ papers, limits: s.detail ? s.limits : limits, loaded: true }))
  },

  open: async (paperId) => {
    const { paper, files, limits, tierLimits } = await paperApi.paper(paperId)
    // 默认打开主文件：点进一篇论文，最想看到的是正文的入口
    const main = files.find((f) => f.path === paper.mainPath) ?? files[0]
    set({
      openPaperId: paperId,
      detail: { paper, files, tierLimits },
      limits,
      selectedFileId: main?.id ?? null,
      pendingJump: null,
      members: null,
    })
    // 名单不挡着打开：编辑器先出来，名字和颜色晚一点到
    if (paper.role !== 'link') void get().loadMembers()
  },

  close: () => set({ openPaperId: null, detail: null, selectedFileId: null, pendingJump: null, members: null }),

  select: (fileId) => set({ selectedFileId: fileId }),

  // 每次都是一个新对象：连点同一条问题两次，编辑器也要再跳一次
  jumpTo: (fileId, line, options) => set({ selectedFileId: fileId, pendingJump: { fileId, line, ...options } }),

  clearJump: () => set({ pendingJump: null }),

  toggleBlame: () => set((s) => ({ blame: !s.blame })),

  refreshDetail: async () => {
    const id = get().openPaperId
    if (!id) return
    const { paper, files, limits, tierLimits } = await paperApi.paper(id)
    // 等的时候换了一篇：这份是上一篇的，不要了
    if (get().openPaperId !== id) return
    set((s) => ({
      detail: { paper, files, tierLimits },
      limits,
      // 选中的文件被别人删了：退回主文件，而不是停在一个不存在的文件上
      selectedFileId: files.some((f) => f.id === s.selectedFileId)
        ? s.selectedFileId
        : (files.find((f) => f.path === paper.mainPath)?.id ?? null),
    }))
  },

  loadMembers: async () => {
    const id = get().openPaperId
    if (!id) return
    try {
      const members = await paperApi.members(id)
      if (get().openPaperId === id) set({ members })
    } catch {
      /* 名单只是名字和颜色，取不到就按「协作者」显示 */
    }
  },

  createPaper: async (source, title, preset = 'basic') => {
    const { id } = await create_(source, title, preset)
    await get().load()
    return id
  },

  updatePaper: async (patch) => {
    const id = get().openPaperId
    if (!id) return
    await paperApi.updatePaper(id, patch)
    await Promise.all([get().refreshDetail(), get().load()])
  },

  deletePaper: async (paperId, confirm) => {
    await paperApi.deletePaper(paperId, confirm)
    if (get().openPaperId === paperId) set({ openPaperId: null, detail: null, selectedFileId: null, members: null })
    await get().load()
  },

  createFile: async (path) => {
    const id = get().openPaperId
    if (!id) return
    const { file } = await paperApi.createPaperFile(id, path)
    await get().refreshDetail()
    set({ selectedFileId: file.id })
  },

  renameFile: async (fileId, path) => {
    const id = get().openPaperId
    if (!id) return
    await paperApi.renamePaperFile(id, fileId, path)
    await get().refreshDetail()
  },

  deleteFile: async (fileId) => {
    const id = get().openPaperId
    if (!id) return
    await paperApi.deletePaperFile(id, fileId)
    await get().refreshDetail()
  },

  uploadFiles: async (items) => {
    const id = get().openPaperId
    if (!id) return []
    const failed: { path: string; message: string }[] = []
    for (const item of items) {
      try {
        await uploadPaperFile(id, item.path, item.file)
      } catch (error) {
        failed.push({ path: item.path, message: error instanceof Error ? error.message : '没传上去' })
      }
    }
    await get().refreshDetail()
    return failed
  },

  importPaper: async (source, input, onProgress) => {
    // 不带模板：模板的 main.tex 会和包里的 main.tex 撞名
    const { id } = await create_(source, input.title, false)
    const failed: { path: string; message: string }[] = []
    let done = 0
    // 一个一个传：和平时上传同一条路，服务端对每个文件照旧校验（免费论文总共 500KB），失败也说得清是哪一个
    for (const file of input.files) {
      try {
        await uploadPaperFile(id, file.path, await file.load())
      } catch (error) {
        failed.push({ path: file.path, message: error instanceof Error ? error.message : '没传上去' })
      }
      onProgress?.(++done, input.files.length)
    }
    const landed = new Set(input.files.map((f) => f.path).filter((path) => !failed.some((f) => f.path === path)))
    const mainPath = input.mainPath && landed.has(input.mainPath) ? input.mainPath : undefined
    await paperApi.updatePaper(id, { engine: input.engine, ...(mainPath ? { mainPath } : {}) }).catch(() => {})
    // 导进来的样子先存一版：之后改坏了，能退回刚导入时
    await paperApi.saveVersion(id, '从 Overleaf 导入').catch(() => {})
    await get().load()
    return { paperId: id, failed }
  },

  reset: () => set({ ...EMPTY }),
}))

// 换了账号（退出、或者退出后换人登录）：上一个人的论文列表和打开着的那篇不留着，免得新登录的人先看见一眼
useAccountStore.subscribe((state, prev) => {
  if (prev.me && state.me?.id !== prev.me.id) usePaperStore.getState().reset()
})
