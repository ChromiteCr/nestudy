import { create } from 'zustand'
import {
  addBoard,
  addWidget,
  deleteBoard,
  deleteWidget,
  listBoards,
  listWidgets,
  renameBoard,
  saveLayouts,
  updateWidget,
} from '@/lib/db/boards'
import { newId } from '@/lib/db/repositories'
import { moveTo, placeNew, resizeTo, type Placed } from '@/lib/widgets/layout'
import { TEMPLATES } from '@/lib/widgets/templates'
import type { Board, BoardWidget, WidgetLayout, WidgetNote, WidgetPauseReason } from '@/types'

export const MAX_WIDGETS_PER_BOARD = 20
export const MAX_NOTES = 10
const DEFAULT_BOARD_NAME = '我的看板'

interface BoardState {
  boards: Board[]
  widgets: BoardWidget[]
  activeBoardId: string | null
  loaded: boolean
  load: () => Promise<void>
  /** 当前看板；一块都没有时建一块默认的 */
  ensureBoard: () => Promise<Board>
  setActive: (id: string) => void
  createBoard: (name: string) => Promise<void>
  renameBoard: (id: string, name: string) => Promise<void>
  removeBoard: (id: string) => Promise<void>
  /** 返回实际放上去几个；看板满了会少放 */
  addTemplate: (templateId: string) => Promise<number>
  moveWidget: (id: string, x: number, y: number) => Promise<void>
  resizeWidget: (id: string, w: number, h: number) => Promise<void>
  removeWidget: (id: string) => Promise<void>
  setPaused: (id: string, reason: WidgetPauseReason | undefined) => Promise<void>
  /** 小组件的草稿状态。不改 rev，沙箱不重启 */
  saveState: (id: string, state: unknown) => Promise<void>
  addNote: (id: string, note: Pick<WidgetNote, 'target' | 'excerpt' | 'text'>) => Promise<boolean>
  removeNote: (id: string, noteId: string) => Promise<void>
}

const placedOn = (widgets: BoardWidget[], boardId: string): Placed[] =>
  widgets.filter((w) => w.boardId === boardId).map((w) => ({ id: w.id, layout: w.layout }))

export const useBoardStore = create<BoardState>((set, get) => {
  // 建默认看板的在途承诺：两处同时要「当前看板」时不能各建一块
  let creating: Promise<Board> | null = null

  const patchWidget = (id: string, patch: Partial<BoardWidget>) =>
    set({ widgets: get().widgets.map((w) => (w.id === id ? { ...w, ...patch } : w)) })

  const applyLayouts = async (layouts: Map<string, WidgetLayout>) => {
    set({ widgets: get().widgets.map((w) => (layouts.has(w.id) ? { ...w, layout: layouts.get(w.id)! } : w)) })
    await saveLayouts(layouts)
  }

  return {
    boards: [],
    widgets: [],
    activeBoardId: null,
    loaded: false,

    load: async () => {
      const [boards, widgets] = await Promise.all([listBoards(), listWidgets()])
      const active = get().activeBoardId
      set({
        boards,
        widgets,
        activeBoardId: boards.some((b) => b.id === active) ? active : (boards[0]?.id ?? null),
        loaded: true,
      })
    },

    ensureBoard: async () => {
      const { boards, activeBoardId } = get()
      const current = boards.find((b) => b.id === activeBoardId) ?? boards[0]
      if (current) return current
      creating ??= addBoard(DEFAULT_BOARD_NAME).then((board) => {
        set({ boards: [...get().boards, board], activeBoardId: board.id })
        creating = null
        return board
      })
      return creating
    },

    setActive: (id) => set({ activeBoardId: id }),

    createBoard: async (name) => {
      const board = await addBoard(name.trim() || DEFAULT_BOARD_NAME)
      set({ boards: [...get().boards, board], activeBoardId: board.id })
    },

    renameBoard: async (id, name) => {
      const trimmed = name.trim()
      if (!trimmed) return
      set({ boards: get().boards.map((b) => (b.id === id ? { ...b, name: trimmed } : b)) })
      await renameBoard(id, trimmed)
    },

    removeBoard: async (id) => {
      await deleteBoard(id)
      await get().load()
    },

    addTemplate: async (templateId) => {
      const template = TEMPLATES.find((t) => t.id === templateId)
      if (!template) return 0
      const board = await get().ensureBoard()
      let placed = placedOn(get().widgets, board.id)
      let added = 0
      for (const t of template.widgets) {
        if (placed.length >= MAX_WIDGETS_PER_BOARD) break
        const widget = await addWidget({
          boardId: board.id,
          title: t.title,
          code: t.code,
          sources: t.sources,
          layout: placeNew(placed, t.w, t.h),
          revisions: [{ at: Date.now(), summary: `从模板「${template.name}」放上来` }],
        })
        placed = [...placed, { id: widget.id, layout: widget.layout }]
        set({ widgets: [...get().widgets, widget] })
        added += 1
      }
      return added
    },

    moveWidget: async (id, x, y) => {
      const widget = get().widgets.find((w) => w.id === id)
      if (widget) await applyLayouts(moveTo(placedOn(get().widgets, widget.boardId), id, x, y))
    },

    resizeWidget: async (id, w, h) => {
      const widget = get().widgets.find((item) => item.id === id)
      if (widget) await applyLayouts(resizeTo(placedOn(get().widgets, widget.boardId), id, w, h))
    },

    removeWidget: async (id) => {
      set({ widgets: get().widgets.filter((w) => w.id !== id) })
      await deleteWidget(id)
    },

    setPaused: async (id, reason) => {
      patchWidget(id, { paused: reason })
      await updateWidget(id, { paused: reason })
    },

    saveState: async (id, state) => {
      patchWidget(id, { state })
      await updateWidget(id, { state })
    },

    addNote: async (id, note) => {
      const widget = get().widgets.find((w) => w.id === id)
      if (!widget || (widget.notes?.length ?? 0) >= MAX_NOTES) return false
      const notes = [...(widget.notes ?? []), { ...note, id: newId(), createdAt: Date.now() }]
      patchWidget(id, { notes })
      await updateWidget(id, { notes })
      return true
    },

    removeNote: async (id, noteId) => {
      const widget = get().widgets.find((w) => w.id === id)
      if (!widget) return
      const notes = (widget.notes ?? []).filter((n) => n.id !== noteId)
      patchWidget(id, { notes })
      await updateWidget(id, { notes })
    },
  }
})
