import { create } from 'zustand'
import { paperApi } from '@/lib/api/papers'
import type { CommentView } from '@/lib/api/types'

/**
 * 论文批注（M6f）。
 *
 * 批注存在服务器上，不在协同文档里（为什么见 server/src/comments.ts：只读的老师也要写得了）。
 * 代价就是这里：队友写的批注不像打字那样即时冒出来，打开论文时取一次，之后每 POLL_MS 轮询一次，
 * 自己写完立刻再取一次。
 *
 * **位置不归这里管。** 服务端只存两头的 Yjs 相对位置，解开要那个文件的协同文档——那是编辑器的事
 * （PaperEditor 里解出绝对位置画高亮，解不开的报上来自动删）。这里只管清单本身。
 */

const POLL_MS = 5000
/**
 * 建起来不足这么久的批注不自动删。
 *
 * 位置引用的是协同文档里某几个字的 id。队友刚写下的批注，它引用的那几个字可能还在路上没到我这儿，
 * 这时候解不出位置，看起来就像「这段被删光了」。等半分钟，那几个字早该到了
 */
const GRACE_MS = 30_000
/** 连着两次都说没了才真删，隔这么久确认一次：一次编辑的中间态也会让位置一瞬间解不开 */
const CONFIRM_MS = 2000

/** 哪些批注上一次看着像没了，什么时候看到的。只在这个标签页里记 */
const goneSince = new Map<string, number>()

/** 选中的原文存这么多就够看了（和服务端一致） */
export const MAX_QUOTE_CHARS = 2000

/** 在编辑器里选中一段、点了「写批注」之后，等着写内容的那一条 */
export interface CommentDraft {
  fileId: string
  path: string
  anchorFrom: string
  anchorTo: string
  quote: string
}

interface CommentState {
  paperId: string | null
  comments: CommentView[]
  loading: boolean
  error: string | null
  /** 界面上正看着哪一条：编辑器里点高亮、批注栏里点一条，都设它 */
  focused: string | null
  /** 正在提交的那一条；新建时是 'new' */
  busy: string | null
  /** 选好了一段、还没写内容的那一条 */
  draft: CommentDraft | null
  /**
   * 还没提交的字（M6h 挪进来）：新批注的内容，和每一条下面打开着的回复框（没有这一条就是没打开）。
   * 放在组件里的话，切到 PDF 那一栏再切回来就没了，而点文件栏里的「结构」、点「→」都会切到 PDF
   */
  draftBody: string
  replies: Record<string, string>

  startDraft: (draft: CommentDraft) => void
  cancelDraft: () => void
  setDraftBody: (text: string) => void
  /** 打开、改、关掉某一条下面的回复框（null 是关掉） */
  setReply: (id: string, text: string | null) => void
  attach: (paperId: string) => Promise<void>
  detach: () => void
  refresh: () => Promise<void>
  focus: (id: string | null) => void
  add: (input: { fileId: string; anchorFrom: string; anchorTo: string; quote: string; body: string }) => Promise<string | null>
  reply: (id: string, body: string) => Promise<string | null>
  setResolved: (id: string, resolved: boolean) => Promise<void>
  remove: (id: string) => Promise<string | null>
  /** 编辑器报：这一条的位置解不开了。要连着两次、而且过了保护期才真删 */
  reportGone: (id: string) => void
  /** 编辑器报：这一条好好的。把上一次的怀疑撤掉 */
  reportAlive: (id: string) => void
}

let timer: ReturnType<typeof setInterval> | null = null

const messageOf = (error: unknown) => (error instanceof Error && error.message ? error.message : '请求失败，请重试')

export const useCommentStore = create<CommentState>((set, get) => {
  const load = async (paperId: string) => {
    try {
      const view = await paperApi.comments(paperId)
      // 取的过程中换了论文：这份清单不是现在这篇的
      if (get().paperId !== paperId) return
      set({ comments: view.comments, error: null })
      // 服务端已经没有的，怀疑记录也清掉，免得越积越多
      for (const id of [...goneSince.keys()]) {
        if (!view.comments.some((c) => c.id === id)) goneSince.delete(id)
      }
    } catch (error) {
      if (get().paperId === paperId) set({ error: messageOf(error) })
    }
  }

  return {
    paperId: null,
    comments: [],
    loading: false,
    error: null,
    focused: null,
    busy: null,
    draft: null,
    draftBody: '',
    replies: {},

    startDraft: (draft) => set({ draft, focused: null }),
    cancelDraft: () => set({ draft: null, draftBody: '' }),
    setDraftBody: (draftBody) => set({ draftBody }),
    setReply: (id, text) =>
      set((s) => {
        const replies = { ...s.replies }
        if (text === null) delete replies[id]
        else replies[id] = text
        return { replies }
      }),

    attach: async (paperId) => {
      if (get().paperId === paperId) return
      if (timer) clearInterval(timer)
      goneSince.clear()
      set({ paperId, comments: [], loading: true, error: null, focused: null, busy: null, draft: null, draftBody: '', replies: {} })
      await load(paperId)
      if (get().paperId !== paperId) return
      set({ loading: false })
      timer = setInterval(() => void load(paperId), POLL_MS)
    },

    detach: () => {
      if (timer) clearInterval(timer)
      timer = null
      goneSince.clear()
      set({
        paperId: null,
        comments: [],
        loading: false,
        error: null,
        focused: null,
        busy: null,
        draft: null,
        draftBody: '',
        replies: {},
      })
    },

    refresh: async () => {
      const { paperId } = get()
      if (paperId) await load(paperId)
    },

    focus: (id) => set({ focused: id }),

    add: async (input) => {
      const { paperId } = get()
      if (!paperId) return '先打开一篇论文。'
      set({ busy: 'new' })
      try {
        const { comment } = await paperApi.addComment(paperId, input)
        if (get().paperId !== paperId) return null
        set((s) => ({ comments: [...s.comments, comment], focused: comment.id, draft: null, draftBody: '' }))
        return null
      } catch (error) {
        return messageOf(error)
      } finally {
        set({ busy: null })
      }
    },

    reply: async (id, body) => {
      const { paperId } = get()
      if (!paperId) return '先打开一篇论文。'
      set({ busy: id })
      try {
        const { reply } = await paperApi.replyToComment(paperId, id, body)
        set((s) => ({
          comments: s.comments.map((c) => (c.id === id ? { ...c, replies: [...c.replies, reply] } : c)),
        }))
        return null
      } catch (error) {
        return messageOf(error)
      } finally {
        set({ busy: null })
      }
    },

    setResolved: async (id, resolved) => {
      const { paperId } = get()
      if (!paperId) return
      set({ busy: id })
      try {
        await paperApi.resolveComment(paperId, id, resolved)
        await load(paperId)
      } catch (error) {
        set({ error: messageOf(error) })
      } finally {
        set({ busy: null })
      }
    },

    remove: async (id) => {
      const { paperId } = get()
      if (!paperId) return '先打开一篇论文。'
      set({ busy: id })
      try {
        await paperApi.deleteComment(paperId, id)
        set((s) => ({ comments: s.comments.filter((c) => c.id !== id), focused: s.focused === id ? null : s.focused }))
        return null
      } catch (error) {
        return messageOf(error)
      } finally {
        set({ busy: null })
      }
    },

    reportGone: (id) => {
      const { paperId, comments } = get()
      const comment = comments.find((c) => c.id === id)
      if (!paperId || !comment) return
      const now = Date.now()
      // 刚写下的不删：它引用的那几个字可能还没同步到我这儿
      if (now - comment.createdAt < GRACE_MS) return
      const first = goneSince.get(id)
      if (first === undefined) {
        goneSince.set(id, now)
        return
      }
      if (now - first < CONFIRM_MS) return
      goneSince.delete(id)
      set((s) => ({ comments: s.comments.filter((c) => c.id !== id), focused: s.focused === id ? null : s.focused }))
      void paperApi.deleteComment(paperId, id, true).catch(() => {
        // 删不掉（网断了、只读的人报的）：下一轮轮询会把它取回来，再判一次
        void get().refresh()
      })
    },

    reportAlive: (id) => {
      goneSince.delete(id)
    },
  }
})

/** 这个文件里的批注，按位置无关的顺序（建的时间）。编辑器画高亮、批注栏分组都用它 */
export function commentsOfFile(comments: CommentView[], fileId: string | null): CommentView[] {
  return fileId ? comments.filter((c) => c.fileId === fileId) : []
}
