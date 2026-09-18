import { useRef, useState } from 'react'
import { COLS, MAX_H, MIN_H, MIN_W } from '@/lib/widgets/layout'
import { useBoardStore } from '@/stores/boardStore'
import { cn } from '@/lib/utils'
import type { BoardWidget, WidgetLayout } from '@/types'
import { WidgetCard } from './WidgetCard'

export const ROW_H = 44
const GAP = 12

type Drag = {
  id: string
  mode: 'move' | 'resize'
  pointerX: number
  pointerY: number
  origin: WidgetLayout
  target: WidgetLayout
}

interface BoardGridProps {
  widgets: BoardWidget[]
  annotating: boolean
  /** 窄屏：单列堆叠，不给拖拽 */
  narrow: boolean
  onOpenDetails: (widget: BoardWidget) => void
  onRevise: (widget: BoardWidget) => void
  onPropose: (widget: BoardWidget, events: unknown[]) => void
  onPicked: (widget: BoardWidget, pick: { target: string; excerpt: string }) => void
}

export function BoardGrid(props: BoardGridProps) {
  const { widgets, narrow } = props
  const moveWidget = useBoardStore((s) => s.moveWidget)
  const resizeWidget = useBoardStore((s) => s.resizeWidget)
  const gridRef = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)

  const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

  const begin = (mode: Drag['mode'], widget: BoardWidget) => (event: React.PointerEvent) => {
    if (narrow || event.button !== 0) return
    event.preventDefault()
    const handle = event.currentTarget as HTMLElement
    handle.setPointerCapture(event.pointerId)
    const start: Drag = {
      id: widget.id,
      mode,
      pointerX: event.clientX,
      pointerY: event.clientY,
      origin: widget.layout,
      target: widget.layout,
    }
    setDrag(start)

    const width = gridRef.current?.clientWidth ?? 0
    const colStep = (width - GAP * (COLS - 1)) / COLS + GAP
    const rowStep = ROW_H + GAP
    let latest = start

    const onMove = (e: PointerEvent) => {
      const dx = Math.round((e.clientX - start.pointerX) / colStep)
      const dy = Math.round((e.clientY - start.pointerY) / rowStep)
      const o = start.origin
      const target: WidgetLayout =
        mode === 'move'
          ? { ...o, x: clamp(o.x + dx, 0, COLS - o.w), y: Math.max(0, o.y + dy) }
          : { ...o, w: clamp(o.w + dx, MIN_W, COLS - o.x), h: clamp(o.h + dy, MIN_H, MAX_H) }
      latest = { ...start, target }
      setDrag(latest)
    }
    const finish = () => {
      handle.removeEventListener('pointermove', onMove)
      handle.removeEventListener('pointerup', finish)
      handle.removeEventListener('pointercancel', finish)
      setDrag(null)
      const { target, origin } = latest
      if (target.x === origin.x && target.y === origin.y && target.w === origin.w && target.h === origin.h) return
      if (mode === 'move') void moveWidget(widget.id, target.x, target.y)
      else void resizeWidget(widget.id, target.w, target.h)
    }
    handle.addEventListener('pointermove', onMove)
    handle.addEventListener('pointerup', finish)
    handle.addEventListener('pointercancel', finish)
  }

  if (narrow) {
    return (
      <div className="flex flex-col gap-3">
        {[...widgets]
          .sort((a, b) => a.layout.y - b.layout.y || a.layout.x - b.layout.x)
          .map((widget) => (
            <WidgetCard
              key={widget.id}
              widget={widget}
              annotating={props.annotating}
              dragging={false}
              onDragHandle={() => {}}
              onResizeHandle={() => {}}
              onOpenDetails={props.onOpenDetails}
              onRevise={props.onRevise}
              onPropose={props.onPropose}
              onPicked={props.onPicked}
              style={{ height: widget.layout.h * ROW_H + (widget.layout.h - 1) * GAP }}
            />
          ))}
      </div>
    )
  }

  return (
    <div
      ref={gridRef}
      className={cn('grid items-stretch', drag && '[&_iframe]:pointer-events-none')}
      style={{
        gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))`,
        gridAutoRows: `${ROW_H}px`,
        gap: GAP,
      }}
    >
      {/* 拖动时在目标格子上留一块虚线，告诉学生松手会落在哪 */}
      {drag && (
        <div
          className="rounded-xl border-2 border-dashed border-muted-foreground/40"
          style={{
            gridColumn: `${drag.target.x + 1} / span ${drag.target.w}`,
            gridRow: `${drag.target.y + 1} / span ${drag.target.h}`,
          }}
        />
      )}
      {widgets.map((widget) => (
        <WidgetCard
          key={widget.id}
          widget={widget}
          annotating={props.annotating}
          dragging={drag?.id === widget.id}
          onDragHandle={begin('move', widget)}
          onResizeHandle={begin('resize', widget)}
          onOpenDetails={props.onOpenDetails}
          onRevise={props.onRevise}
          onPropose={props.onPropose}
          onPicked={props.onPicked}
          style={{
            gridColumn: `${widget.layout.x + 1} / span ${widget.layout.w}`,
            gridRow: `${widget.layout.y + 1} / span ${widget.layout.h}`,
          }}
        />
      ))}
    </div>
  )
}
