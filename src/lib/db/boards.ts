import { db } from './index'
import { newId } from './repositories'
import type { Board, BoardWidget, WidgetLayout } from '@/types'

export function listBoards(): Promise<Board[]> {
  return db.boards.orderBy('order').toArray()
}

export async function addBoard(name: string): Promise<Board> {
  const last = await db.boards.orderBy('order').last()
  const board: Board = { id: newId(), name, order: (last?.order ?? -1) + 1, createdAt: Date.now() }
  await db.boards.add(board)
  return board
}

export async function renameBoard(id: string, name: string): Promise<void> {
  await db.boards.update(id, { name })
}

/** 删看板连同上面的小组件一起删 */
export async function deleteBoard(id: string): Promise<void> {
  await db.transaction('rw', db.boards, db.widgets, async () => {
    await db.widgets.where('boardId').equals(id).delete()
    await db.boards.delete(id)
  })
}

export function listWidgets(): Promise<BoardWidget[]> {
  return db.widgets.toArray()
}

export async function addWidget(
  input: Omit<BoardWidget, 'id' | 'rev' | 'createdAt' | 'updatedAt'>,
): Promise<BoardWidget> {
  const now = Date.now()
  const widget: BoardWidget = { ...input, id: newId(), rev: 1, createdAt: now, updatedAt: now }
  await db.widgets.add(widget)
  return widget
}

export async function updateWidget(id: string, patch: Partial<Omit<BoardWidget, 'id'>>): Promise<void> {
  await db.widgets.update(id, { ...patch, updatedAt: Date.now() })
}

export async function deleteWidget(id: string): Promise<void> {
  await db.widgets.delete(id)
}

export async function saveLayouts(layouts: Map<string, WidgetLayout>): Promise<void> {
  await db.transaction('rw', db.widgets, async () => {
    for (const [id, layout] of layouts) await db.widgets.update(id, { layout })
  })
}
