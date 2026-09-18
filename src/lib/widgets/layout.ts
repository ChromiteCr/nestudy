import type { WidgetLayout } from '@/types'

/** 12 列网格；行高由界面决定，这里只管格子 */
export const COLS = 12
export const MIN_W = 2
export const MIN_H = 2
export const MAX_H = 24

export interface Placed {
  id: string
  layout: WidgetLayout
}

const overlaps = (a: WidgetLayout, b: WidgetLayout) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

export function clampLayout(l: WidgetLayout): WidgetLayout {
  const w = Math.min(COLS, Math.max(MIN_W, Math.round(l.w)))
  const h = Math.min(MAX_H, Math.max(MIN_H, Math.round(l.h)))
  const x = Math.min(COLS - w, Math.max(0, Math.round(l.x)))
  const y = Math.max(0, Math.round(l.y))
  return { x, y, w, h }
}

/**
 * 先把 pinned 放在它要的位置，其余按从上到下的顺序避让（撞了就往下挪），
 * 最后整体往上收紧——和常见看板的「重力」一致，不会留下莫名其妙的空洞。
 */
function settle(items: Placed[], pinnedId?: string): Map<string, WidgetLayout> {
  const pinned = items.find((i) => i.id === pinnedId)
  const rest = items
    .filter((i) => i.id !== pinnedId)
    .sort((a, b) => a.layout.y - b.layout.y || a.layout.x - b.layout.x)

  const placed: Placed[] = pinned ? [pinned] : []
  for (const item of rest) {
    const l = { ...item.layout }
    for (let hit = placed.find((p) => overlaps(p.layout, l)); hit; hit = placed.find((p) => overlaps(p.layout, l))) {
      l.y = hit.layout.y + hit.layout.h
    }
    placed.push({ id: item.id, layout: l })
  }
  return compact(placed)
}

export function compact(items: Placed[]): Map<string, WidgetLayout> {
  const done: Placed[] = []
  for (const item of [...items].sort((a, b) => a.layout.y - b.layout.y || a.layout.x - b.layout.x)) {
    const l = { ...item.layout }
    while (l.y > 0 && !done.some((d) => overlaps(d.layout, { ...l, y: l.y - 1 }))) l.y -= 1
    done.push({ id: item.id, layout: l })
  }
  return new Map(done.map((d) => [d.id, d.layout]))
}

export function moveTo(items: Placed[], id: string, x: number, y: number): Map<string, WidgetLayout> {
  return settle(items.map((i) => (i.id === id ? { id, layout: clampLayout({ ...i.layout, x, y }) } : i)), id)
}

export function resizeTo(items: Placed[], id: string, w: number, h: number): Map<string, WidgetLayout> {
  return settle(items.map((i) => (i.id === id ? { id, layout: clampLayout({ ...i.layout, w, h }) } : i)), id)
}

/** 新小组件放在最底下那一行的空位里 */
export function placeNew(items: Placed[], w: number, h: number): WidgetLayout {
  const bottom = items.reduce((max, i) => Math.max(max, i.layout.y + i.layout.h), 0)
  for (let y = 0; y <= bottom; y++) {
    for (let x = 0; x + w <= COLS; x++) {
      const candidate = clampLayout({ x, y, w, h })
      if (!items.some((i) => overlaps(i.layout, candidate))) return candidate
    }
  }
  return clampLayout({ x: 0, y: bottom, w, h })
}
